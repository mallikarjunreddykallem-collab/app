import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  TouchableOpacity,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  Switch,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useWeighbridgeStore } from '../../store/weighbridgeStore';
import { weightSimulator } from '../../utils/weightSimulator';
import { bluetoothService } from '../../services/bluetoothService';
import { api } from '../../services/api';
import { router } from 'expo-router';

const COMMODITIES = [
  'Sand', 'Gravel', 'Coal', 'Iron Ore', 'Wheat', 'Rice', 'Sugar',
  'Cement', 'Steel', 'Cotton', 'Limestone', 'Fly Ash', 'Scrap Metal',
  'Fertilizer', 'Salt'
];

const TYRE_COUNTS = [
  { label: 'Select...', value: '' },
  { label: '4 – Light Vehicle', value: '4' },
  { label: '6 – Small Truck', value: '6' },
  { label: '10 – Medium Truck', value: '10' },
  { label: '12 – Large Truck', value: '12' },
  { label: '14 – Heavy Truck', value: '14' },
  { label: '16 – Trailer', value: '16' },
  { label: '18 – Semi Trailer', value: '18' },
  { label: '22 – Heavy Trailer', value: '22' },
  { label: 'Other', value: 'other' },
];

export default function HomeScreen() {
  const { currentWeight, isWeightStable, setCurrentWeight, setWeightStable, currentRecord, setCurrentRecord } = useWeighbridgeStore();
  
  const [mode, setMode] = useState<'new' | 'first' | 'complete'>('new');
  const [useBluetoothMode, setUseBluetoothMode] = useState(false);
  const [bluetoothConnected, setBluetoothConnected] = useState(false);
  
  const [mode, setMode] = useState<'new' | 'first' | 'complete'>('new');
  const [formData, setFormData] = useState({
    ticket_no: '',
    vehicle_no: '',
    commodity: 'Sand',
    party_supplier: '',
    destination: '',
    tyre_count: '10',
    custom_tyre_count: '',
    remarks: '',
  });
  const [lookupTicket, setLookupTicket] = useState('');
  const [loading, setLoading] = useState(false);
  const [showCommodityPicker, setShowCommodityPicker] = useState(false);
  const [showTyrePicker, setShowTyrePicker] = useState(false);

  // Weight simulator or Bluetooth
  useEffect(() => {
    const checkBluetoothConnection = async () => {
      const isConnected = await bluetoothService.isConnected();
      setBluetoothConnected(isConnected);
      if (isConnected) {
        setUseBluetoothMode(true);
      }
    };

    checkBluetoothConnection();

    if (!useBluetoothMode) {
      // Use simulator
      weightSimulator.start((weight, stable) => {
        setCurrentWeight(Math.round(weight * 100) / 100);
        setWeightStable(stable);
      });

      return () => weightSimulator.stop();
    }
    // Bluetooth mode handles weight updates through its own listener
  }, [useBluetoothMode]);

  // Generate ticket number
  useEffect(() => {
    const generateTicketNo = async () => {
      try {
        const settings = await api.getSettings();
        const records = await api.getWeighments({});
        const nextNo = settings.starting_ticket_no + records.length;
        setFormData(prev => ({ ...prev, ticket_no: `WB${String(nextNo).padStart(6, '0')}` }));
      } catch (error) {
        console.error('Failed to generate ticket:', error);
        setFormData(prev => ({ ...prev, ticket_no: `WB${String(Date.now()).slice(-6)}` }));
      }
    };

    if (mode === 'new' && !formData.ticket_no) {
      generateTicketNo();
    }
  }, [mode]);

  const handleZero = () => {
    weightSimulator.zero();
    Alert.alert('Success', 'Scale zeroed');
  };

  const handleTare = () => {
    weightSimulator.tare();
    Alert.alert('Success', 'Scale tared');
  };

  const handleSimulateVehicle = () => {
    weightSimulator.simulateVehicleArrival();
  };

  const handleLookupTicket = async () => {
    if (!lookupTicket) {
      Alert.alert('Error', 'Please enter a ticket number');
      return;
    }

    try {
      setLoading(true);
      const record = await api.getWeighmentByTicket(lookupTicket);
      
      if (record.status === 'completed') {
        Alert.alert('Info', 'This ticket is already completed');
        return;
      }

      setCurrentRecord(record);
      setFormData({
        ticket_no: record.ticket_no,
        vehicle_no: record.vehicle_no,
        commodity: record.commodity,
        party_supplier: record.party_supplier,
        destination: record.destination,
        tyre_count: record.tyre_count,
        custom_tyre_count: record.custom_tyre_count || '',
        remarks: record.remarks || '',
      });
      setMode('complete');
      Alert.alert('Success', `Loaded pending transaction for ${record.vehicle_no}`);
    } catch (error) {
      Alert.alert('Error', 'Ticket not found');
    } finally {
      setLoading(false);
    }
  };

  const handleSaveFirstWeighment = async () => {
    if (!formData.vehicle_no || !formData.commodity) {
      Alert.alert('Error', 'Please fill in vehicle number and commodity');
      return;
    }

    if (currentWeight < 100) {
      Alert.alert('Error', 'Weight too low. Please ensure vehicle is on scale');
      return;
    }

    try {
      setLoading(true);
      
      // Create new record
      const newRecord = await api.createWeighment(formData);
      
      // Add first weighment (gross)
      const weighmentData = {
        weighment_id: `W${Date.now()}`,
        gross: currentWeight,
        tare: 0,
        net: 0,
      };
      
      const updatedRecord = await api.addWeighmentToRecord(newRecord.id!, weighmentData);
      
      setCurrentRecord(updatedRecord);
      Alert.alert(
        'First Weighment Complete',
        `Gross Weight: ${currentWeight} kg\n\nTicket: ${formData.ticket_no}\nVehicle: ${formData.vehicle_no}\n\nPlease unload/load vehicle and return for second weighment.`,
        [{ text: 'OK', onPress: () => {
          setMode('new');
          setFormData(prev => ({ ...prev, vehicle_no: '', party_supplier: '', destination: '', remarks: '' }));
        }}]
      );
    } catch (error) {
      Alert.alert('Error', 'Failed to save weighment');
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  const handleCompleteWeighment = async () => {
    if (!currentRecord) {
      Alert.alert('Error', 'No pending transaction loaded');
      return;
    }

    if (currentWeight < 100) {
      Alert.alert('Error', 'Weight too low. Please ensure vehicle is on scale');
      return;
    }

    try {
      setLoading(true);
      
      const firstWeighment = currentRecord.weighments[0];
      const gross = firstWeighment.gross;
      const tare = currentWeight;
      const net = Math.abs(gross - tare);

      const weighmentData = {
        weighment_id: `W${Date.now()}`,
        gross: gross,
        tare: tare,
        net: net,
      };
      
      const updatedRecord = await api.addWeighmentToRecord(currentRecord.id!, weighmentData);
      
      Alert.alert(
        'Weighment Complete',
        `Gross Weight: ${gross} kg\nTare Weight: ${tare} kg\nNet Weight: ${net} kg\n\nTicket: ${formData.ticket_no}`,
        [{ 
          text: 'View Ticket', 
          onPress: () => router.push('/(tabs)/reports')
        }]
      );
      
      // Reset form
      setMode('new');
      setCurrentRecord(null);
      setFormData(prev => ({ 
        ...prev, 
        vehicle_no: '', 
        party_supplier: '', 
        destination: '', 
        remarks: '',
        ticket_no: ''
      }));
      
    } catch (error) {
      Alert.alert('Error', 'Failed to complete weighment');
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  const handleClear = () => {
    Alert.alert(
      'Clear Form',
      'Are you sure you want to clear all fields?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Clear',
          style: 'destructive',
          onPress: () => {
            setFormData({
              ticket_no: '',
              vehicle_no: '',
              commodity: 'Sand',
              party_supplier: '',
              destination: '',
              tyre_count: '10',
              custom_tyre_count: '',
              remarks: '',
            });
            setMode('new');
            setCurrentRecord(null);
          },
        },
      ]
    );
  };

  return (
    <KeyboardAvoidingView 
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      style={styles.container}
    >
      <ScrollView style={styles.scrollView} contentContainerStyle={styles.content}>
        {/* Live Weight Display */}
        <View style={styles.weightContainer}>
          <Text style={styles.weightLabel}>LIVE WEIGHT READING</Text>
          <View style={styles.weightDisplay}>
            <Text style={styles.weightValue}>
              {currentWeight.toFixed(2)}
            </Text>
            <Text style={styles.weightUnit}>kg</Text>
          </View>
          <View style={styles.stabilityIndicator}>
            <View style={[styles.stabilityDot, isWeightStable && styles.stabilityDotActive]} />
            <Text style={[styles.stabilityText, isWeightStable && styles.stabilityTextActive]}>
              {isWeightStable ? 'STABLE' : 'STABILIZING...'}
            </Text>
          </View>
          
          <View style={styles.weightActions}>
            <TouchableOpacity style={styles.weightButton} onPress={handleZero}>
              <Ionicons name="sync" size={18} color="#fff" />
              <Text style={styles.weightButtonText}>ZERO</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.weightButton} onPress={handleTare}>
              <Ionicons name="remove-circle" size={18} color="#fff" />
              <Text style={styles.weightButtonText}>TARE</Text>
            </TouchableOpacity>
            <TouchableOpacity style={[styles.weightButton, styles.simulateButton]} onPress={handleSimulateVehicle}>
              <Ionicons name="car" size={18} color="#1a1a2e" />
              <Text style={[styles.weightButtonText, styles.simulateButtonText]}>SIMULATE</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Transaction Mode */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Transaction Mode</Text>
          <View style={styles.modeSelector}>
            <TouchableOpacity
              style={[styles.modeButton, mode === 'new' && styles.modeButtonActive]}
              onPress={() => setMode('new')}
            >
              <Ionicons name="add-circle" size={20} color={mode === 'new' ? '#4ecca3' : '#94a3b8'} />
              <Text style={[styles.modeButtonText, mode === 'new' && styles.modeButtonTextActive]}>
                New Entry
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.modeButton, mode === 'complete' && styles.modeButtonActive]}
              onPress={() => setMode('complete')}
            >
              <Ionicons name="checkmark-circle" size={20} color={mode === 'complete' ? '#4ecca3' : '#94a3b8'} />
              <Text style={[styles.modeButtonText, mode === 'complete' && styles.modeButtonTextActive]}>
                Complete
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Lookup for Complete Mode */}
        {mode === 'complete' && !currentRecord && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Lookup Pending Transaction</Text>
            <View style={styles.lookupContainer}>
              <TextInput
                style={styles.lookupInput}
                placeholder="Enter Ticket Number"
                placeholderTextColor="#64748b"
                value={lookupTicket}
                onChangeText={setLookupTicket}
                autoCapitalize="characters"
              />
              <TouchableOpacity 
                style={styles.lookupButton}
                onPress={handleLookupTicket}
                disabled={loading}
              >
                {loading ? (
                  <ActivityIndicator color="#1a1a2e" />
                ) : (
                  <Ionicons name="search" size={20} color="#1a1a2e" />
                )}
              </TouchableOpacity>
            </View>
          </View>
        )}

        {/* Vehicle Details Form */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Vehicle Details</Text>
          
          <View style={styles.formGroup}>
            <Text style={styles.label}>Ticket No.</Text>
            <TextInput
              style={[styles.input, styles.inputDisabled]}
              value={formData.ticket_no}
              editable={false}
            />
          </View>

          <View style={styles.formGroup}>
            <Text style={styles.label}>Vehicle No. *</Text>
            <TextInput
              style={styles.input}
              placeholder="e.g., MH12AB1234"
              placeholderTextColor="#64748b"
              value={formData.vehicle_no}
              onChangeText={(text) => setFormData(prev => ({ ...prev, vehicle_no: text.toUpperCase() }))}
              autoCapitalize="characters"
              editable={mode === 'new'}
            />
          </View>

          <View style={styles.formGroup}>
            <Text style={styles.label}>Commodity *</Text>
            <TouchableOpacity 
              style={styles.picker}
              onPress={() => setShowCommodityPicker(!showCommodityPicker)}
            >
              <Text style={styles.pickerText}>{formData.commodity}</Text>
              <Ionicons name="chevron-down" size={20} color="#94a3b8" />
            </TouchableOpacity>
            {showCommodityPicker && (
              <View style={styles.pickerOptions}>
                {COMMODITIES.map(commodity => (
                  <TouchableOpacity
                    key={commodity}
                    style={styles.pickerOption}
                    onPress={() => {
                      setFormData(prev => ({ ...prev, commodity }));
                      setShowCommodityPicker(false);
                    }}
                  >
                    <Text style={styles.pickerOptionText}>{commodity}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            )}
          </View>

          <View style={styles.formGroup}>
            <Text style={styles.label}>Party / Supplier</Text>
            <TextInput
              style={styles.input}
              placeholder="Enter party/supplier name"
              placeholderTextColor="#64748b"
              value={formData.party_supplier}
              onChangeText={(text) => setFormData(prev => ({ ...prev, party_supplier: text }))}
              editable={mode === 'new'}
            />
          </View>

          <View style={styles.formGroup}>
            <Text style={styles.label}>Destination</Text>
            <TextInput
              style={styles.input}
              placeholder="Enter destination"
              placeholderTextColor="#64748b"
              value={formData.destination}
              onChangeText={(text) => setFormData(prev => ({ ...prev, destination: text }))}
              editable={mode === 'new'}
            />
          </View>

          <View style={styles.formGroup}>
            <Text style={styles.label}>No. of Tyres</Text>
            <TouchableOpacity 
              style={styles.picker}
              onPress={() => setShowTyrePicker(!showTyrePicker)}
            >
              <Text style={styles.pickerText}>
                {TYRE_COUNTS.find(t => t.value === formData.tyre_count)?.label || 'Select...'}
              </Text>
              <Ionicons name="chevron-down" size={20} color="#94a3b8" />
            </TouchableOpacity>
            {showTyrePicker && (
              <View style={styles.pickerOptions}>
                {TYRE_COUNTS.map(tyre => (
                  <TouchableOpacity
                    key={tyre.value}
                    style={styles.pickerOption}
                    onPress={() => {
                      setFormData(prev => ({ ...prev, tyre_count: tyre.value }));
                      setShowTyrePicker(false);
                    }}
                  >
                    <Text style={styles.pickerOptionText}>{tyre.label}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            )}
          </View>

          {formData.tyre_count === 'other' && (
            <View style={styles.formGroup}>
              <Text style={styles.label}>Custom Tyre Count</Text>
              <TextInput
                style={styles.input}
                placeholder="Enter number of tyres"
                placeholderTextColor="#64748b"
                value={formData.custom_tyre_count}
                onChangeText={(text) => setFormData(prev => ({ ...prev, custom_tyre_count: text }))}
                keyboardType="number-pad"
              />
            </View>
          )}

          <View style={styles.formGroup}>
            <Text style={styles.label}>Remarks</Text>
            <TextInput
              style={[styles.input, styles.textArea]}
              placeholder="Additional notes..."
              placeholderTextColor="#64748b"
              value={formData.remarks}
              onChangeText={(text) => setFormData(prev => ({ ...prev, remarks: text }))}
              multiline
              numberOfLines={3}
            />
          </View>
        </View>

        {/* Action Buttons */}
        <View style={styles.actions}>
          {mode === 'new' ? (
            <TouchableOpacity
              style={[styles.primaryButton, loading && styles.buttonDisabled]}
              onPress={handleSaveFirstWeighment}
              disabled={loading}
            >
              {loading ? (
                <ActivityIndicator color="#1a1a2e" />
              ) : (
                <>
                  <Ionicons name="save" size={20} color="#1a1a2e" />
                  <Text style={styles.primaryButtonText}>SAVE FIRST WEIGHMENT</Text>
                </>
              )}
            </TouchableOpacity>
          ) : (
            <TouchableOpacity
              style={[styles.primaryButton, (!currentRecord || loading) && styles.buttonDisabled]}
              onPress={handleCompleteWeighment}
              disabled={!currentRecord || loading}
            >
              {loading ? (
                <ActivityIndicator color="#1a1a2e" />
              ) : (
                <>
                  <Ionicons name="checkmark-done" size={20} color="#1a1a2e" />
                  <Text style={styles.primaryButtonText}>COMPLETE WEIGHMENT</Text>
                </>
              )}
            </TouchableOpacity>
          )}

          <TouchableOpacity style={styles.secondaryButton} onPress={handleClear}>
            <Ionicons name="close-circle" size={20} color="#ef4444" />
            <Text style={styles.secondaryButtonText}>CLEAR FORM</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0f0f1e',
  },
  scrollView: {
    flex: 1,
  },
  content: {
    padding: 16,
    paddingBottom: 32,
  },
  weightContainer: {
    backgroundColor: '#1a1a2e',
    borderRadius: 16,
    padding: 20,
    marginBottom: 16,
    borderWidth: 2,
    borderColor: '#16213e',
  },
  weightLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#94a3b8',
    textAlign: 'center',
    marginBottom: 12,
    letterSpacing: 1,
  },
  weightDisplay: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'center',
    marginBottom: 12,
  },
  weightValue: {
    fontSize: 56,
    fontWeight: 'bold',
    color: '#4ecca3',
    fontVariant: ['tabular-nums'],
  },
  weightUnit: {
    fontSize: 24,
    fontWeight: '600',
    color: '#94a3b8',
    marginLeft: 8,
  },
  stabilityIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  stabilityDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#ef4444',
    marginRight: 8,
  },
  stabilityDotActive: {
    backgroundColor: '#4ecca3',
  },
  stabilityText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#ef4444',
    letterSpacing: 1,
  },
  stabilityTextActive: {
    color: '#4ecca3',
  },
  weightActions: {
    flexDirection: 'row',
    gap: 8,
  },
  weightButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#16213e',
    padding: 12,
    borderRadius: 8,
    gap: 6,
  },
  simulateButton: {
    backgroundColor: '#4ecca3',
  },
  weightButtonText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#fff',
    letterSpacing: 0.5,
  },
  simulateButtonText: {
    color: '#1a1a2e',
  },
  section: {
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#fff',
    marginBottom: 12,
  },
  modeSelector: {
    flexDirection: 'row',
    gap: 12,
  },
  modeButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#1a1a2e',
    padding: 16,
    borderRadius: 12,
    gap: 8,
    borderWidth: 2,
    borderColor: '#16213e',
  },
  modeButtonActive: {
    borderColor: '#4ecca3',
    backgroundColor: 'rgba(78, 204, 163, 0.1)',
  },
  modeButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#94a3b8',
  },
  modeButtonTextActive: {
    color: '#4ecca3',
  },
  lookupContainer: {
    flexDirection: 'row',
    gap: 12,
  },
  lookupInput: {
    flex: 1,
    backgroundColor: '#1a1a2e',
    borderWidth: 2,
    borderColor: '#16213e',
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontSize: 16,
    color: '#fff',
  },
  lookupButton: {
    width: 52,
    height: 52,
    backgroundColor: '#4ecca3',
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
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
  input: {
    backgroundColor: '#1a1a2e',
    borderWidth: 2,
    borderColor: '#16213e',
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontSize: 16,
    color: '#fff',
  },
  inputDisabled: {
    backgroundColor: '#16213e',
    color: '#94a3b8',
  },
  textArea: {
    height: 80,
    textAlignVertical: 'top',
  },
  picker: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#1a1a2e',
    borderWidth: 2,
    borderColor: '#16213e',
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  pickerText: {
    fontSize: 16,
    color: '#fff',
  },
  pickerOptions: {
    marginTop: 8,
    backgroundColor: '#1a1a2e',
    borderRadius: 12,
    borderWidth: 2,
    borderColor: '#16213e',
    maxHeight: 200,
  },
  pickerOption: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#16213e',
  },
  pickerOptionText: {
    fontSize: 16,
    color: '#fff',
  },
  actions: {
    gap: 12,
    marginTop: 8,
  },
  primaryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#4ecca3',
    paddingVertical: 16,
    borderRadius: 12,
    gap: 8,
  },
  primaryButtonText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#1a1a2e',
    letterSpacing: 0.5,
  },
  secondaryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'transparent',
    paddingVertical: 16,
    borderRadius: 12,
    gap: 8,
    borderWidth: 2,
    borderColor: '#ef4444',
  },
  secondaryButtonText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#ef4444',
    letterSpacing: 0.5,
  },
  buttonDisabled: {
    opacity: 0.5,
  },
});
