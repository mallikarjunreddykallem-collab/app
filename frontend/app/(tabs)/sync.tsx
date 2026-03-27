import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Alert,
  ActivityIndicator,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { api } from '../../services/api';
import { format } from 'date-fns';

export default function SyncScreen() {
  const [syncing, setSyncing] = useState(false);
  const [lastSync, setLastSync] = useState<Date | null>(null);
  const [localCount, setLocalCount] = useState(0);
  const [remoteCount, setRemoteCount] = useState(0);
  const [syncLog, setSyncLog] = useState<string[]>([]);

  const addLog = (message: string) => {
    const timestamp = format(new Date(), 'HH:mm:ss');
    setSyncLog(prev => [`[${timestamp}] ${message}`, ...prev].slice(0, 20));
  };

  const handleSync = async () => {
    try {
      setSyncing(true);
      addLog('Starting sync...');

      // Get local records
      const localRecords = await api.getWeighments({});
      setLocalCount(localRecords.length);
      addLog(`Found ${localRecords.length} local records`);

      // Push to server (in a real app, this would sync to a remote server)
      addLog('Pushing records to server...');
      await api.syncPush(localRecords);
      addLog(`Successfully pushed ${localRecords.length} records`);

      // Pull from server
      addLog('Pulling records from server...');
      const pullResult = await api.syncPull();
      setRemoteCount(pullResult.count);
      addLog(`Pulled ${pullResult.count} records from server`);

      setLastSync(new Date());
      addLog('Sync completed successfully');
      Alert.alert('Success', 'Sync completed successfully');
    } catch (error) {
      console.error('Sync failed:', error);
      addLog('❌ Sync failed: ' + (error as Error).message);
      Alert.alert('Error', 'Sync failed. Please try again.');
    } finally {
      setSyncing(false);
    }
  };

  const handlePull = async () => {
    try {
      setSyncing(true);
      addLog('Pulling records from server...');
      const result = await api.syncPull();
      setRemoteCount(result.count);
      addLog(`✓ Pulled ${result.count} records`);
      Alert.alert('Success', `Pulled ${result.count} records`);
    } catch (error) {
      addLog('❌ Pull failed');
      Alert.alert('Error', 'Failed to pull records');
    } finally {
      setSyncing(false);
    }
  };

  const handlePush = async () => {
    try {
      setSyncing(true);
      addLog('Pushing records to server...');
      const localRecords = await api.getWeighments({});
      await api.syncPush(localRecords);
      addLog(`✓ Pushed ${localRecords.length} records`);
      Alert.alert('Success', `Pushed ${localRecords.length} records`);
    } catch (error) {
      addLog('❌ Push failed');
      Alert.alert('Error', 'Failed to push records');
    } finally {
      setSyncing(false);
    }
  };

  const clearLog = () => {
    setSyncLog([]);
    addLog('Log cleared');
  };

  return (
    <View style={styles.container}>
      <ScrollView style={styles.content}>
        {/* Sync Status */}
        <View style={styles.statusCard}>
          <View style={styles.statusHeader}>
            <Ionicons name="cloud" size={32} color="#4ecca3" />
            <Text style={styles.statusTitle}>Sync Status</Text>
          </View>
          
          <View style={styles.statusRow}>
            <View style={styles.statusItem}>
              <Text style={styles.statusValue}>{localCount}</Text>
              <Text style={styles.statusLabel}>Local Records</Text>
            </View>
            
            <View style={styles.statusDivider} />
            
            <View style={styles.statusItem}>
              <Text style={styles.statusValue}>{remoteCount}</Text>
              <Text style={styles.statusLabel}>Remote Records</Text>
            </View>
          </View>

          <View style={styles.lastSync}>
            <Ionicons name="time" size={16} color="#94a3b8" />
            <Text style={styles.lastSyncText}>
              Last sync: {lastSync ? format(lastSync, 'MMM dd, HH:mm') : 'Never'}
            </Text>
          </View>
        </View>

        {/* Sync Actions */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Sync Actions</Text>
          
          <TouchableOpacity
            style={[styles.actionButton, styles.syncButton]}
            onPress={handleSync}
            disabled={syncing}
          >
            {syncing ? (
              <ActivityIndicator color="#1a1a2e" />
            ) : (
              <>
                <Ionicons name="sync" size={20} color="#1a1a2e" />
                <Text style={styles.actionButtonText}>SYNC NOW</Text>
              </>
            )}
          </TouchableOpacity>

          <View style={styles.actionRow}>
            <TouchableOpacity
              style={[styles.actionButton, styles.pullButton]}
              onPress={handlePull}
              disabled={syncing}
            >
              <Ionicons name="arrow-down" size={20} color="#3b82f6" />
              <Text style={[styles.actionButtonText, { color: '#3b82f6' }]}>PULL</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.actionButton, styles.pushButton]}
              onPress={handlePush}
              disabled={syncing}
            >
              <Ionicons name="arrow-up" size={20} color="#8b5cf6" />
              <Text style={[styles.actionButtonText, { color: '#8b5cf6' }]}>PUSH</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Sync Provider Info */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Sync Provider</Text>
          <View style={styles.providerCard}>
            <Ionicons name="server" size={24} color="#4ecca3" />
            <View style={styles.providerInfo}>
              <Text style={styles.providerName}>Custom API</Text>
              <Text style={styles.providerUrl}>{process.env.EXPO_PUBLIC_BACKEND_URL}/api</Text>
            </View>
            <View style={styles.statusDot} />
          </View>
        </View>

        {/* Sync Log */}
        <View style={styles.section}>
          <View style={styles.logHeader}>
            <Text style={styles.sectionTitle}>Sync Log</Text>
            <TouchableOpacity onPress={clearLog}>
              <Text style={styles.clearLogButton}>Clear</Text>
            </TouchableOpacity>
          </View>
          
          <View style={styles.logContainer}>
            {syncLog.length === 0 ? (
              <Text style={styles.logEmpty}>// No sync activity yet</Text>
            ) : (
              syncLog.map((log, index) => (
                <Text key={index} style={styles.logEntry}>{log}</Text>
              ))
            )}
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
    gap: 12,
    marginBottom: 20,
  },
  statusTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#fff',
  },
  statusRow: {
    flexDirection: 'row',
    marginBottom: 16,
  },
  statusItem: {
    flex: 1,
    alignItems: 'center',
  },
  statusValue: {
    fontSize: 32,
    fontWeight: 'bold',
    color: '#4ecca3',
    marginBottom: 4,
  },
  statusLabel: {
    fontSize: 12,
    color: '#94a3b8',
  },
  statusDivider: {
    width: 1,
    backgroundColor: '#16213e',
  },
  lastSync: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: '#16213e',
  },
  lastSyncText: {
    fontSize: 14,
    color: '#94a3b8',
  },
  section: {
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#fff',
    marginBottom: 12,
  },
  actionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
    borderRadius: 12,
    gap: 8,
    marginBottom: 12,
  },
  syncButton: {
    backgroundColor: '#4ecca3',
  },
  pullButton: {
    flex: 1,
    backgroundColor: 'rgba(59, 130, 246, 0.15)',
    borderWidth: 2,
    borderColor: '#3b82f6',
  },
  pushButton: {
    flex: 1,
    backgroundColor: 'rgba(139, 92, 246, 0.15)',
    borderWidth: 2,
    borderColor: '#8b5cf6',
  },
  actionButtonText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#1a1a2e',
    letterSpacing: 0.5,
  },
  actionRow: {
    flexDirection: 'row',
    gap: 12,
  },
  providerCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1a1a2e',
    padding: 16,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: '#16213e',
    gap: 12,
  },
  providerInfo: {
    flex: 1,
  },
  providerName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#fff',
    marginBottom: 4,
  },
  providerUrl: {
    fontSize: 12,
    color: '#94a3b8',
  },
  statusDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: '#4ecca3',
  },
  logHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  clearLogButton: {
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
  },
  logEmpty: {
    fontSize: 14,
    color: '#64748b',
    fontStyle: 'italic',
  },
  logEntry: {
    fontSize: 12,
    color: '#cbd5e1',
    marginBottom: 8,
    fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace',
  },
});