import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
  Switch,
  TextInput,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { bluetoothService, RS232FrameFormat, BluetoothConfig, WeighbridgeData } from '../../services/bluetoothService';
import { useWeighbridgeStore } from '../../store/weighbridgeStore';
import { BluetoothDevice } from 'react-native-bluetooth-classic';

const BAUD_RATES = [1200, 2400, 4800, 9600, 19200, 38400, 115200];
const FRAME_FORMATS = [
  { label: 'ST,GS,NNNNNN.NNkg', value: RS232FrameFormat.STANDARD },
  { label: 'CSV Weight', value: RS232FrameFormat.CSV_WEIGHT },
  { label: 'Custom Regex', value: RS232FrameFormat.CUSTOM },
];

export default function BluetoothScreen() {
  const { setCurrentWeight, setWeightStable } = useWeighbridgeStore();
  
  const [devices, setDevices] = useState<BluetoothDevice[]>([]);
  const [connectedDevice, setConnectedDevice] = useState<BluetoothDevice | null>(null);
  const [scanning, setScanning] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const [rawData, setRawData] = useState<string[]>([]);
  const [lastWeight, setLastWeight] = useState<WeighbridgeData | null>(null);
  
  // Configuration
  const [config, setConfig] = useState<BluetoothConfig>({
    baudRate: 9600,
    dataBits: 8,
    stopBits: 1,
    parity: 'none',
    frameFormat: RS232FrameFormat.STANDARD,
    customRegex: '',
  });

  useEffect(() => {
    checkConnection();
    setupWeightListener();
    return () => {
      bluetoothService.onWeightData(() => {});
    };
  }, []);

  const checkConnection = async () => {
    const device = bluetoothService.getConnectedDevice();
    if (device) {
      const isConnected = await bluetoothService.isConnected();
      if (isConnected) {
        setConnectedDevice(device);
      }
    }
  };

  const setupWeightListener = () => {
    bluetoothService.onWeightData((data: WeighbridgeData) => {
      setLastWeight(data);
      
      // Convert to kg if needed
      let weightInKg = data.weight;
      if (data.unit === 't') weightInKg *= 1000;
      else if (data.unit === 'lb') weightInKg *= 0.453592;
      
      setCurrentWeight(weightInKg);
      setWeightStable(data.stable);
      
      // Add to raw data log
      setRawData(prev => [
        `[${new Date().toLocaleTimeString()}] ${data.raw} → ${weightInKg.toFixed(2)} kg`,
        ...prev.slice(0, 19),
      ]);
    });
  };

  const handleScan = async () => {
    setScanning(true);
    try {
      const pairedDevices = await bluetoothService.scanPairedDevices();
      setDevices(pairedDevices);
      
      if (pairedDevices.length === 0) {
        Alert.alert(
          'No Devices Found',
          'Please pair your Bluetooth RS232 adapter in phone settings first.'
        );
      }
    } catch (error) {
      Alert.alert('Error', 'Failed to scan for devices');
    } finally {
      setScanning(false);
    }
  };

  const handleConnect = async (device: BluetoothDevice) => {
    setConnecting(true);
    try {
      // Update config first
      bluetoothService.setConfig(config);
      
      const connected = await bluetoothService.connect(device);
      if (connected) {
        setConnectedDevice(device);
        Alert.alert('Success', `Connected to ${device.name}`);
      } else {
        Alert.alert('Error', 'Failed to connect to device');
      }
    } catch (error) {
      Alert.alert('Error', (error as Error).message);
    } finally {
      setConnecting(false);
    }
  };

  const handleDisconnect = async () => {
    try {
      await bluetoothService.disconnect();
      setConnectedDevice(null);
      Alert.alert('Disconnected', 'Bluetooth device disconnected');
    } catch (error) {
      Alert.alert('Error', 'Failed to disconnect');
    }
  };

  const clearLog = () => {
    setRawData([]);
  };

  const testConnection = async () => {
    if (!connectedDevice) {
      Alert.alert('Error', 'No device connected');
      return;
    }

    const isConnected = await bluetoothService.isConnected();
    if (isConnected) {
      Alert.alert('Connection Test', 'Device is connected and ready!');
    } else {
      Alert.alert('Connection Test', 'Device is not responding');
    }
  };

  return (
    <View style={styles.container}>
      <ScrollView style={styles.content}>
        {/* Connection Status */}
        <View style={styles.statusCard}>
          <View style={styles.statusHeader}>
            <View style={styles.statusIcon}>
              <Ionicons 
                name={connectedDevice ? "bluetooth" : "bluetooth-outline"} 
                size={32} 
                color={connectedDevice ? "#4ecca3" : "#94a3b8"} 
              />
            </View>
            <View style={styles.statusInfo}>
              <Text style={styles.statusTitle}>
                {connectedDevice ? 'Connected' : 'Disconnected'}
              </Text>
              {connectedDevice && (
                <Text style={styles.statusDevice}>{connectedDevice.name}</Text>
              )}
            </View>
            <View style={[styles.statusDot, connectedDevice && styles.statusDotActive]} />
          </View>

          {connectedDevice && lastWeight && (
            <View style={styles.liveWeightCard}>
              <Text style={styles.liveWeightLabel}>LIVE WEIGHT</Text>
              <Text style={styles.liveWeightValue}>
                {lastWeight.weight.toFixed(2)} {lastWeight.unit}
              </Text>
              <Text style={[styles.liveWeightStatus, lastWeight.stable && styles.liveWeightStatusStable]}>
                {lastWeight.stable ? '● STABLE' : '○ UNSTABLE'}
              </Text>
            </View>
          )}

          {connectedDevice && (
            <View style={styles.statusActions}>
              <TouchableOpacity style={styles.statusButton} onPress={testConnection}>
                <Ionicons name="pulse" size={16} color="#4ecca3" />
                <Text style={styles.statusButtonText}>Test</Text>
              </TouchableOpacity>
              <TouchableOpacity 
                style={[styles.statusButton, styles.disconnectButton]} 
                onPress={handleDisconnect}
              >
                <Ionicons name="close-circle" size={16} color="#ef4444" />
                <Text style={[styles.statusButtonText, styles.disconnectButtonText]}>Disconnect</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>

        {/* Device List */}
        {!connectedDevice && (
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Available Devices</Text>
              <TouchableOpacity onPress={handleScan} disabled={scanning}>
                <Ionicons 
                  name="refresh" 
                  size={24} 
                  color={scanning ? "#64748b" : "#4ecca3"} 
                />
              </TouchableOpacity>
            </View>

            {scanning ? (
              <View style={styles.loadingContainer}>
                <ActivityIndicator color="#4ecca3" />
                <Text style={styles.loadingText}>Scanning for devices...</Text>
              </View>
            ) : devices.length === 0 ? (
              <View style={styles.emptyContainer}>
                <Ionicons name="bluetooth-outline" size={48} color="#64748b" />
                <Text style={styles.emptyText}>No devices found</Text>
                <Text style={styles.emptyHint}>
                  Pair your RS232 adapter in phone settings
                </Text>
                <TouchableOpacity style={styles.scanButton} onPress={handleScan}>
                  <Ionicons name="scan" size={20} color="#1a1a2e" />
                  <Text style={styles.scanButtonText}>SCAN FOR DEVICES</Text>
                </TouchableOpacity>
              </View>
            ) : (
              <View style={styles.deviceList}>
                {devices.map((device) => (
                  <TouchableOpacity
                    key={device.id}
                    style={styles.deviceCard}
                    onPress={() => handleConnect(device)}
                    disabled={connecting}
                  >
                    <Ionicons name="bluetooth" size={24} color="#4ecca3" />
                    <View style={styles.deviceInfo}>
                      <Text style={styles.deviceName}>{device.name || 'Unknown Device'}</Text>
                      <Text style={styles.deviceAddress}>{device.address}</Text>
                    </View>
                    {connecting ? (
                      <ActivityIndicator color="#4ecca3" />
                    ) : (
                      <Ionicons name="chevron-forward" size={24} color="#94a3b8" />
                    )}
                  </TouchableOpacity>
                ))}
              </View>
            )}
          </View>
        )}

        {/* RS232 Serial Settings */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>RS232 Serial Settings</Text>

          <View style={styles.formGroup}>
            <Text style={styles.label}>Baud Rate</Text>
            <View style={styles.optionGrid}>
              {BAUD_RATES.map(rate => (
                <TouchableOpacity
                  key={rate}
                  style={[styles.optionButton, config.baudRate === rate && styles.optionButtonActive]}
                  onPress={() => setConfig(prev => ({ ...prev, baudRate: rate }))}
                >
                  <Text style={[styles.optionText, config.baudRate === rate && styles.optionTextActive]}>
                    {rate}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          <View style={styles.formGroup}>
            <Text style={styles.label}>Data Bits</Text>
            <View style={styles.optionRow}>
              <TouchableOpacity
                style={[styles.optionButton, config.dataBits === 7 && styles.optionButtonActive]}
                onPress={() => setConfig(prev => ({ ...prev, dataBits: 7 }))}
              >
                <Text style={[styles.optionText, config.dataBits === 7 && styles.optionTextActive]}>7</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.optionButton, config.dataBits === 8 && styles.optionButtonActive]}
                onPress={() => setConfig(prev => ({ ...prev, dataBits: 8 }))}
              >
                <Text style={[styles.optionText, config.dataBits === 8 && styles.optionTextActive]}>8</Text>
              </TouchableOpacity>
            </View>
          </View>

          <View style={styles.formGroup}>
            <Text style={styles.label}>Frame Format</Text>
            {FRAME_FORMATS.map(format => (
              <TouchableOpacity
                key={format.value}
                style={[styles.formatOption, config.frameFormat === format.value && styles.formatOptionActive]}
                onPress={() => setConfig(prev => ({ ...prev, frameFormat: format.value }))}
              >
                <View style={styles.radio}>
                  {config.frameFormat === format.value && (
                    <View style={styles.radioInner} />
                  )}
                </View>
                <Text style={[styles.formatLabel, config.frameFormat === format.value && styles.formatLabelActive]}>
                  {format.label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          {config.frameFormat === RS232FrameFormat.CUSTOM && (
            <View style={styles.formGroup}>
              <Text style={styles.label}>Custom Parse Regex</Text>
              <TextInput
                style={styles.input}
                value={config.customRegex}
                onChangeText={(text) => setConfig(prev => ({ ...prev, customRegex: text }))}
                placeholder="e.g., ([\d.]+)\s*(kg|t)"
                placeholderTextColor="#64748b"
                autoCapitalize="none"
              />
            </View>
          )}
        </View>

        {/* Raw Data Monitor */}
        <View style={styles.section}>
          <View style={styles.logHeader}>
            <Text style={styles.sectionTitle}>Raw Data Monitor</Text>
            <TouchableOpacity onPress={clearLog}>
              <Text style={styles.clearButton}>Clear</Text>
            </TouchableOpacity>
          </View>
          
          <View style={styles.logContainer}>
            {rawData.length === 0 ? (
              <Text style={styles.logEmpty}>// Waiting for data...</Text>
            ) : (
              rawData.map((log, index) => (
                <Text key={index} style={styles.logEntry}>{log}</Text>
              ))
            )}
          </View>
        </View>

        {/* Help Section */}
        <View style={styles.helpCard}>
          <Ionicons name="information-circle" size={24} color="#3b82f6" />
          <View style={styles.helpContent}>
            <Text style={styles.helpTitle}>How it works</Text>
            <Text style={styles.helpText}>
              Connect your RS232 weighbridge to a Bluetooth SPP adapter (HC-05, HC-06, BT232). 
              Pair the adapter in your phone's Bluetooth settings, then scan and connect here.
            </Text>
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0f0f1e',
  },
  content: {
    flex: 1,
    padding: 16,
  },
  statusCard: {
    backgroundColor: '#1a1a2e',
    borderRadius: 16,
    padding: 20,
    marginBottom: 16,
    borderWidth: 2,
    borderColor: '#16213e',
  },
  statusHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  statusIcon: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: 'rgba(78, 204, 163, 0.15)',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  statusInfo: {
    flex: 1,
  },
  statusTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#fff',
    marginBottom: 4,
  },
  statusDevice: {
    fontSize: 14,
    color: '#94a3b8',
  },
  statusDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: '#ef4444',
  },
  statusDotActive: {
    backgroundColor: '#4ecca3',
  },
  liveWeightCard: {
    backgroundColor: 'rgba(78, 204, 163, 0.1)',
    borderRadius: 12,
    padding: 16,
    alignItems: 'center',
    marginBottom: 16,
  },
  liveWeightLabel: {
    fontSize: 12,
    color: '#94a3b8',
    marginBottom: 8,
  },
  liveWeightValue: {
    fontSize: 32,
    fontWeight: 'bold',
    color: '#4ecca3',
    marginBottom: 8,
  },
  liveWeightStatus: {
    fontSize: 12,
    color: '#ef4444',
    fontWeight: '600',
  },
  liveWeightStatusStable: {
    color: '#4ecca3',
  },
  statusActions: {
    flexDirection: 'row',
    gap: 12,
  },
  statusButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(78, 204, 163, 0.15)',
    paddingVertical: 12,
    borderRadius: 10,
    gap: 6,
    borderWidth: 2,
    borderColor: '#4ecca3',
  },
  disconnectButton: {
    backgroundColor: 'rgba(239, 68, 68, 0.15)',
    borderColor: '#ef4444',
  },
  statusButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#4ecca3',
  },
  disconnectButtonText: {
    color: '#ef4444',
  },
  section: {
    marginBottom: 24,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#fff',
  },
  loadingContainer: {
    padding: 32,
    alignItems: 'center',
  },
  loadingText: {
    fontSize: 14,
    color: '#94a3b8',
    marginTop: 12,
  },
  emptyContainer: {
    padding: 32,
    alignItems: 'center',
  },
  emptyText: {
    fontSize: 16,
    color: '#cbd5e1',
    marginTop: 12,
    marginBottom: 4,
  },
  emptyHint: {
    fontSize: 14,
    color: '#64748b',
    textAlign: 'center',
    marginBottom: 24,
  },
  scanButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#4ecca3',
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 10,
    gap: 8,
  },
  scanButtonText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#1a1a2e',
  },
  deviceList: {
    gap: 12,
  },
  deviceCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1a1a2e',
    padding: 16,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: '#16213e',
    gap: 12,
  },
  deviceInfo: {
    flex: 1,
  },
  deviceName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#fff',
    marginBottom: 4,
  },
  deviceAddress: {
    fontSize: 12,
    color: '#94a3b8',
  },
  formGroup: {
    marginBottom: 16,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    color: '#cbd5e1',
    marginBottom: 8,
  },
  optionGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  optionRow: {
    flexDirection: 'row',
    gap: 8,
  },
  optionButton: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: '#1a1a2e',
    borderRadius: 8,
    borderWidth: 2,
    borderColor: '#16213e',
  },
  optionButtonActive: {
    backgroundColor: 'rgba(78, 204, 163, 0.15)',
    borderColor: '#4ecca3',
  },
  optionText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#94a3b8',
  },
  optionTextActive: {
    color: '#4ecca3',
  },
  formatOption: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1a1a2e',
    padding: 14,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: '#16213e',
    marginBottom: 8,
    gap: 12,
  },
  formatOptionActive: {
    backgroundColor: 'rgba(78, 204, 163, 0.1)',
    borderColor: '#4ecca3',
  },
  radio: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: '#94a3b8',
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioInner: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#4ecca3',
  },
  formatLabel: {
    fontSize: 14,
    color: '#cbd5e1',
  },
  formatLabelActive: {
    color: '#4ecca3',
    fontWeight: '600',
  },
  input: {
    backgroundColor: '#1a1a2e',
    borderWidth: 2,
    borderColor: '#16213e',
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontSize: 14,
    color: '#fff',
    fontFamily: 'monospace',
  },
  logHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  clearButton: {
    fontSize: 14,
    fontWeight: '600',
    color: '#ef4444',
  },
  logContainer: {
    backgroundColor: '#1a1a2e',
    borderRadius: 12,
    padding: 16,
    borderWidth: 2,
    borderColor: '#16213e',
    minHeight: 200,
    maxHeight: 300,
  },
  logEmpty: {
    fontSize: 14,
    color: '#64748b',
    fontStyle: 'italic',
  },
  logEntry: {
    fontSize: 11,
    color: '#cbd5e1',
    marginBottom: 6,
    fontFamily: 'monospace',
  },
  helpCard: {
    flexDirection: 'row',
    backgroundColor: 'rgba(59, 130, 246, 0.1)',
    padding: 16,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: 'rgba(59, 130, 246, 0.3)',
    gap: 12,
    marginBottom: 32,
  },
  helpContent: {
    flex: 1,
  },
  helpTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#3b82f6',
    marginBottom: 6,
  },
  helpText: {
    fontSize: 13,
    color: '#94a3b8',
    lineHeight: 18,
  },
});
