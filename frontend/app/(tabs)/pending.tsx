import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  RefreshControl,
  Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { api } from '../../services/api';
import { WeighmentRecord } from '../../store/weighbridgeStore';
import { router } from 'expo-router';
import { useFocusEffect } from '@react-navigation/native';

export default function PendingScreen() {
  const [pendingRecords, setPendingRecords] = useState<WeighmentRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const loadPendingRecords = async () => {
    try {
      setLoading(true);
      const records = await api.getWeighments({ status: 'pending' });
      setPendingRecords(records);
    } catch (error) {
      console.error('Failed to load pending records:', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useFocusEffect(
    useCallback(() => {
      loadPendingRecords();
    }, [])
  );

  const onRefresh = () => {
    setRefreshing(true);
    loadPendingRecords();
  };

  const handleDelete = (record: WeighmentRecord) => {
    Alert.alert(
      'Delete Record',
      `Are you sure you want to delete ticket ${record.ticket_no}?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await api.deleteWeighment(record.id!);
              loadPendingRecords();
              Alert.alert('Success', 'Record deleted');
            } catch (error) {
              Alert.alert('Error', 'Failed to delete record');
            }
          },
        },
      ]
    );
  };

  const renderItem = ({ item }: { item: WeighmentRecord }) => {
    const firstWeighment = item.weighments[0];
    const grossWeight = firstWeighment?.gross || 0;

    return (
      <View style={styles.card}>
        <View style={styles.cardHeader}>
          <View>
            <Text style={styles.ticketNo}>{item.ticket_no}</Text>
            <Text style={styles.vehicleNo}>{item.vehicle_no}</Text>
          </View>
          <View style={styles.badge}>
            <Ionicons name="hourglass" size={16} color="#f59e0b" />
            <Text style={styles.badgeText}>PENDING</Text>
          </View>
        </View>

        <View style={styles.cardBody}>
          <InfoRow icon="cube" label="Commodity" value={item.commodity} />
          <InfoRow icon="person" label="Party/Supplier" value={item.party_supplier || '-'} />
          <InfoRow icon="location" label="Destination" value={item.destination || '-'} />
          <InfoRow 
            icon="scale" 
            label="Gross Weight" 
            value={`${grossWeight.toFixed(2)} kg`}
            highlight
          />
        </View>

        <View style={styles.cardFooter}>
          <TouchableOpacity
            style={styles.completeButton}
            onPress={() => router.push('/(tabs)/home')}
          >
            <Ionicons name="checkmark-circle" size={20} color="#1a1a2e" />
            <Text style={styles.completeButtonText}>Complete Weighment</Text>
          </TouchableOpacity>
          
          <TouchableOpacity
            style={styles.deleteButton}
            onPress={() => handleDelete(item)}
          >
            <Ionicons name="trash" size={20} color="#ef4444" />
          </TouchableOpacity>
        </View>
      </View>
    );
  };

  return (
    <View style={styles.container}>
      {loading && !refreshing ? (
        <View style={styles.centerContainer}>
          <Ionicons name="hourglass" size={48} color="#4ecca3" />
          <Text style={styles.emptyText}>Loading...</Text>
        </View>
      ) : pendingRecords.length === 0 ? (
        <View style={styles.centerContainer}>
          <Ionicons name="checkmark-done-circle" size={64} color="#4ecca3" />
          <Text style={styles.emptyTitle}>No Pending Transactions</Text>
          <Text style={styles.emptyText}>
            All weighments have been completed
          </Text>
        </View>
      ) : (
        <FlatList
          data={pendingRecords}
          renderItem={renderItem}
          keyExtractor={(item) => item.id || item.ticket_no}
          contentContainerStyle={styles.list}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor="#4ecca3"
              colors={['#4ecca3']}
            />
          }
        />
      )}
    </View>
  );
}

function InfoRow({ icon, label, value, highlight }: any) {
  return (
    <View style={styles.infoRow}>
      <View style={styles.infoLabel}>
        <Ionicons name={icon} size={16} color="#94a3b8" />
        <Text style={styles.infoLabelText}>{label}</Text>
      </View>
      <Text style={[styles.infoValue, highlight && styles.infoValueHighlight]}>
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0f0f1e',
  },
  centerContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
  },
  emptyTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#fff',
    marginTop: 16,
    marginBottom: 8,
  },
  emptyText: {
    fontSize: 16,
    color: '#94a3b8',
    textAlign: 'center',
  },
  list: {
    padding: 16,
  },
  card: {
    backgroundColor: '#1a1a2e',
    borderRadius: 16,
    padding: 16,
    marginBottom: 16,
    borderWidth: 2,
    borderColor: '#16213e',
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 16,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#16213e',
  },
  ticketNo: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#4ecca3',
    marginBottom: 4,
  },
  vehicleNo: {
    fontSize: 16,
    fontWeight: '600',
    color: '#fff',
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(245, 158, 11, 0.15)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    gap: 6,
  },
  badgeText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#f59e0b',
    letterSpacing: 0.5,
  },
  cardBody: {
    marginBottom: 16,
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  infoLabel: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  infoLabelText: {
    fontSize: 14,
    color: '#94a3b8',
  },
  infoValue: {
    fontSize: 14,
    fontWeight: '600',
    color: '#fff',
    textAlign: 'right',
  },
  infoValueHighlight: {
    color: '#4ecca3',
    fontSize: 16,
    fontWeight: '700',
  },
  cardFooter: {
    flexDirection: 'row',
    gap: 12,
  },
  completeButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#4ecca3',
    paddingVertical: 12,
    borderRadius: 10,
    gap: 8,
  },
  completeButtonText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#1a1a2e',
  },
  deleteButton: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(239, 68, 68, 0.15)',
    borderRadius: 10,
    borderWidth: 2,
    borderColor: 'rgba(239, 68, 68, 0.3)',
  },
});
