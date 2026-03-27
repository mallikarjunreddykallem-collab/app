import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  FlatList,
  RefreshControl,
  Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { api } from '../../services/api';
import { WeighmentRecord, DashboardStats } from '../../store/weighbridgeStore';
import { format } from 'date-fns';
import { useFocusEffect } from '@react-navigation/native';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';

export default function ReportsScreen() {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [records, setRecords] = useState<WeighmentRecord[]>([]);
  const [filteredRecords, setFilteredRecords] = useState<WeighmentRecord[]>([]);
  const [filter, setFilter] = useState<'all' | 'today' | 'week'>('today');
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const loadData = async () => {
    try {
      setLoading(true);
      const [statsData, allRecords] = await Promise.all([
        api.getDashboardStats(),
        api.getWeighments({ status: 'completed' }),
      ]);
      
      setStats(statsData);
      setRecords(allRecords);
      applyFilter(allRecords, filter);
    } catch (error) {
      console.error('Failed to load reports:', error);
      Alert.alert('Error', 'Failed to load reports');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [])
  );

  const onRefresh = () => {
    setRefreshing(true);
    loadData();
  };

  const applyFilter = (data: WeighmentRecord[], filterType: 'all' | 'today' | 'week') => {
    const now = new Date();
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const weekStart = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);

    let filtered = data;

    if (filterType === 'today') {
      filtered = data.filter(r => {
        const recordDate = new Date(r.created_at!);
        return recordDate >= todayStart;
      });
    } else if (filterType === 'week') {
      filtered = data.filter(r => {
        const recordDate = new Date(r.created_at!);
        return recordDate >= weekStart;
      });
    }

    setFilteredRecords(filtered);
  };

  const handleFilterChange = (newFilter: 'all' | 'today' | 'week') => {
    setFilter(newFilter);
    applyFilter(records, newFilter);
  };

  const handleExportCSV = async () => {
    try {
      const response = await api.exportRecords('csv');
      const csvData = response.data;
      
      // Create HTML for printing/sharing
      const html = `
        <html>
          <head>
            <style>
              body { font-family: Arial, sans-serif; padding: 20px; }
              pre { white-space: pre-wrap; }
            </style>
          </head>
          <body>
            <h1>Weighbridge Records Export</h1>
            <pre>${csvData}</pre>
          </body>
        </html>
      `;
      
      const { uri } = await Print.printToFileAsync({ html });
      await Sharing.shareAsync(uri, { UTI: '.pdf', mimeType: 'application/pdf' });
    } catch (error) {
      Alert.alert('Error', 'Failed to export records');
      console.error(error);
    }
  };

  const renderRecord = ({ item }: { item: WeighmentRecord }) => {
    const weighment = item.weighments[0];
    const date = item.created_at ? format(new Date(item.created_at), 'MMM dd, HH:mm') : '-';

    return (
      <View style={styles.recordCard}>
        <View style={styles.recordHeader}>
          <View>
            <Text style={styles.recordTicket}>{item.ticket_no}</Text>
            <Text style={styles.recordDate}>{date}</Text>
          </View>
          <View style={styles.netBadge}>
            <Text style={styles.netLabel}>NET</Text>
            <Text style={styles.netValue}>{item.total_net.toFixed(2)}</Text>
            <Text style={styles.netUnit}>kg</Text>
          </View>
        </View>

        <View style={styles.recordBody}>
          <RecordInfo icon="car" label="Vehicle" value={item.vehicle_no} />
          <RecordInfo icon="cube" label="Commodity" value={item.commodity} />
          <RecordInfo icon="person" label="Party" value={item.party_supplier || '-'} />
          
          <View style={styles.weighmentDetails}>
            <View style={styles.weighmentItem}>
              <Text style={styles.weighmentLabel}>Gross</Text>
              <Text style={styles.weighmentValue}>{weighment?.gross.toFixed(2) || '-'} kg</Text>
            </View>
            <View style={styles.weighmentDivider} />
            <View style={styles.weighmentItem}>
              <Text style={styles.weighmentLabel}>Tare</Text>
              <Text style={styles.weighmentValue}>{weighment?.tare.toFixed(2) || '-'} kg</Text>
            </View>
          </View>
        </View>
      </View>
    );
  };

  return (
    <View style={styles.container}>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor="#4ecca3"
            colors={['#4ecca3']}
          />
        }
      >
        {/* Dashboard Stats */}
        <View style={styles.statsContainer}>
          <StatCard
            icon="calendar"
            label="Today Trips"
            value={stats?.today_trips.toString() || '0'}
            color="#4ecca3"
          />
          <StatCard
            icon="scale"
            label="Total Net"
            value={`${((stats?.today_total_net || 0) / 1000).toFixed(2)}T`}
            color="#3b82f6"
          />
          <StatCard
            icon="stats-chart"
            label="Avg Net"
            value={`${((stats?.avg_net_per_trip || 0) / 1000).toFixed(2)}T`}
            color="#8b5cf6"
          />
          <StatCard
            icon="hourglass"
            label="Pending"
            value={stats?.pending_count.toString() || '0'}
            color="#f59e0b"
          />
        </View>

        {/* Filter Buttons */}
        <View style={styles.filterContainer}>
          <FilterButton
            label="All"
            active={filter === 'all'}
            onPress={() => handleFilterChange('all')}
          />
          <FilterButton
            label="Today"
            active={filter === 'today'}
            onPress={() => handleFilterChange('today')}
          />
          <FilterButton
            label="This Week"
            active={filter === 'week'}
            onPress={() => handleFilterChange('week')}
          />
        </View>

        {/* Export Button */}
        <TouchableOpacity style={styles.exportButton} onPress={handleExportCSV}>
          <Ionicons name="download" size={20} color="#1a1a2e" />
          <Text style={styles.exportButtonText}>Export CSV</Text>
        </TouchableOpacity>

        {/* Records List */}
        <View style={styles.recordsHeader}>
          <Text style={styles.recordsTitle}>
            Completed Weighments ({filteredRecords.length})
          </Text>
        </View>

        {loading && !refreshing ? (
          <View style={styles.centerContainer}>
            <Text style={styles.loadingText}>Loading...</Text>
          </View>
        ) : filteredRecords.length === 0 ? (
          <View style={styles.emptyContainer}>
            <Ionicons name="document-text-outline" size={64} color="#94a3b8" />
            <Text style={styles.emptyText}>No records found</Text>
          </View>
        ) : (
          <View style={styles.recordsList}>
            {filteredRecords.map((record) => (
              <View key={record.id || record.ticket_no}>
                {renderRecord({ item: record })}
              </View>
            ))}
          </View>
        )}
      </ScrollView>
    </View>
  );
}

function StatCard({ icon, label, value, color }: any) {
  return (
    <View style={styles.statCard}>
      <View style={[styles.statIcon, { backgroundColor: `${color}20` }]}>
        <Ionicons name={icon} size={24} color={color} />
      </View>
      <Text style={styles.statLabel}>{label}</Text>
      <Text style={styles.statValue}>{value}</Text>
    </View>
  );
}

function FilterButton({ label, active, onPress }: any) {
  return (
    <TouchableOpacity
      style={[styles.filterButton, active && styles.filterButtonActive]}
      onPress={onPress}
    >
      <Text style={[styles.filterButtonText, active && styles.filterButtonTextActive]}>
        {label}
      </Text>
    </TouchableOpacity>
  );
}

function RecordInfo({ icon, label, value }: any) {
  return (
    <View style={styles.recordInfo}>
      <Ionicons name={icon} size={16} color="#94a3b8" />
      <Text style={styles.recordInfoLabel}>{label}:</Text>
      <Text style={styles.recordInfoValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0f0f1e',
  },
  content: {
    padding: 16,
  },
  statsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginBottom: 16,
  },
  statCard: {
    flex: 1,
    minWidth: '47%',
    backgroundColor: '#1a1a2e',
    borderRadius: 16,
    padding: 16,
    borderWidth: 2,
    borderColor: '#16213e',
  },
  statIcon: {
    width: 48,
    height: 48,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  statLabel: {
    fontSize: 12,
    color: '#94a3b8',
    marginBottom: 4,
  },
  statValue: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#fff',
  },
  filterContainer: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 16,
  },
  filterButton: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 10,
    backgroundColor: '#1a1a2e',
    borderWidth: 2,
    borderColor: '#16213e',
    alignItems: 'center',
  },
  filterButtonActive: {
    backgroundColor: 'rgba(78, 204, 163, 0.15)',
    borderColor: '#4ecca3',
  },
  filterButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#94a3b8',
  },
  filterButtonTextActive: {
    color: '#4ecca3',
  },
  exportButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#4ecca3',
    paddingVertical: 14,
    borderRadius: 12,
    gap: 8,
    marginBottom: 16,
  },
  exportButtonText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#1a1a2e',
  },
  recordsHeader: {
    marginBottom: 16,
  },
  recordsTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#fff',
  },
  recordsList: {
    gap: 12,
  },
  recordCard: {
    backgroundColor: '#1a1a2e',
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
    borderWidth: 2,
    borderColor: '#16213e',
  },
  recordHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 12,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#16213e',
  },
  recordTicket: {
    fontSize: 16,
    fontWeight: '700',
    color: '#4ecca3',
    marginBottom: 4,
  },
  recordDate: {
    fontSize: 12,
    color: '#94a3b8',
  },
  netBadge: {
    alignItems: 'flex-end',
  },
  netLabel: {
    fontSize: 10,
    color: '#94a3b8',
    marginBottom: 2,
  },
  netValue: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#4ecca3',
  },
  netUnit: {
    fontSize: 12,
    color: '#94a3b8',
  },
  recordBody: {
    gap: 8,
  },
  recordInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  recordInfoLabel: {
    fontSize: 14,
    color: '#94a3b8',
  },
  recordInfoValue: {
    fontSize: 14,
    fontWeight: '600',
    color: '#fff',
  },
  weighmentDetails: {
    flexDirection: 'row',
    marginTop: 8,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#16213e',
  },
  weighmentItem: {
    flex: 1,
    alignItems: 'center',
  },
  weighmentLabel: {
    fontSize: 12,
    color: '#94a3b8',
    marginBottom: 4,
  },
  weighmentValue: {
    fontSize: 16,
    fontWeight: '600',
    color: '#fff',
  },
  weighmentDivider: {
    width: 1,
    backgroundColor: '#16213e',
  },
  centerContainer: {
    padding: 32,
    alignItems: 'center',
  },
  loadingText: {
    fontSize: 16,
    color: '#94a3b8',
  },
  emptyContainer: {
    padding: 48,
    alignItems: 'center',
  },
  emptyText: {
    fontSize: 16,
    color: '#94a3b8',
    marginTop: 16,
  },
});
