import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  TouchableOpacity,
  Alert,
  Switch,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { api } from '../../services/api';
import { CompanySettings } from '../../store/weighbridgeStore';

export default function SettingsScreen() {
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [settings, setSettings] = useState<CompanySettings>({
    company_name: 'Mayuri Weigh Bridge',
    location: '',
    phone: '',
    gst_number: '',
    display_unit: 'kg',
    decimal_places: 2,
    starting_ticket_no: 1,
    auto_print: false,
  });

  useEffect(() => {
    loadSettings();
  }, []);

  const loadSettings = async () => {
    try {
      setLoading(true);
      const data = await api.getSettings();
      setSettings(data);
    } catch (error) {
      console.error('Failed to load settings:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    try {
      setSaving(true);
      await api.updateSettings(settings);
      Alert.alert('Success', 'Settings saved successfully');
    } catch (error) {
      Alert.alert('Error', 'Failed to save settings');
      console.error(error);
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#4ecca3" />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <ScrollView style={styles.content}>
        {/* Company Info */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Ionicons name="business" size={24} color="#4ecca3" />
            <Text style={styles.sectionTitle}>Company Information</Text>
          </View>

          <View style={styles.formGroup}>
            <Text style={styles.label}>Company Name</Text>
            <TextInput
              style={styles.input}
              value={settings.company_name}
              onChangeText={(text) => setSettings(prev => ({ ...prev, company_name: text }))}
              placeholder="Enter company name"
              placeholderTextColor="#64748b"
            />
          </View>

          <View style={styles.formGroup}>
            <Text style={styles.label}>Location / Address</Text>
            <TextInput
              style={[styles.input, styles.textArea]}
              value={settings.location}
              onChangeText={(text) => setSettings(prev => ({ ...prev, location: text }))}
              placeholder="Enter location"
              placeholderTextColor="#64748b"
              multiline
              numberOfLines={2}
            />
          </View>

          <View style={styles.formGroup}>
            <Text style={styles.label}>Phone</Text>
            <TextInput
              style={styles.input}
              value={settings.phone}
              onChangeText={(text) => setSettings(prev => ({ ...prev, phone: text }))}
              placeholder="Enter phone number"
              placeholderTextColor="#64748b"
              keyboardType="phone-pad"
            />
          </View>

          <View style={styles.formGroup}>
            <Text style={styles.label}>GST Number</Text>
            <TextInput
              style={styles.input}
              value={settings.gst_number}
              onChangeText={(text) => setSettings(prev => ({ ...prev, gst_number: text.toUpperCase() }))}
              placeholder="Enter GST number"
              placeholderTextColor="#64748b"
              autoCapitalize="characters"
            />
          </View>
        </View>

        {/* Weight Settings */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Ionicons name="scale" size={24} color="#4ecca3" />
            <Text style={styles.sectionTitle}>Weight Settings</Text>
          </View>

          <View style={styles.formGroup}>
            <Text style={styles.label}>Display Unit</Text>
            <View style={styles.unitSelector}>
              {['kg', 'Ton', 'Quintal', 'lbs'].map(unit => (
                <TouchableOpacity
                  key={unit}
                  style={[
                    styles.unitButton,
                    settings.display_unit === unit && styles.unitButtonActive
                  ]}
                  onPress={() => setSettings(prev => ({ ...prev, display_unit: unit }))}
                >
                  <Text style={[
                    styles.unitButtonText,
                    settings.display_unit === unit && styles.unitButtonTextActive
                  ]}>
                    {unit}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          <View style={styles.formGroup}>
            <Text style={styles.label}>Decimal Places</Text>
            <View style={styles.unitSelector}>
              {[0, 1, 2, 3].map(places => (
                <TouchableOpacity
                  key={places}
                  style={[
                    styles.unitButton,
                    settings.decimal_places === places && styles.unitButtonActive
                  ]}
                  onPress={() => setSettings(prev => ({ ...prev, decimal_places: places }))}
                >
                  <Text style={[
                    styles.unitButtonText,
                    settings.decimal_places === places && styles.unitButtonTextActive
                  ]}>
                    {places}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        </View>

        {/* Ticket Settings */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Ionicons name="receipt" size={24} color="#4ecca3" />
            <Text style={styles.sectionTitle}>Ticket Settings</Text>
          </View>

          <View style={styles.formGroup}>
            <Text style={styles.label}>Starting Ticket Number</Text>
            <TextInput
              style={styles.input}
              value={settings.starting_ticket_no.toString()}
              onChangeText={(text) => {
                const num = parseInt(text) || 1;
                setSettings(prev => ({ ...prev, starting_ticket_no: num }));
              }}
              placeholder="1"
              placeholderTextColor="#64748b"
              keyboardType="number-pad"
            />
          </View>

          <View style={styles.switchRow}>
            <View style={styles.switchLabel}>
              <Ionicons name="print" size={20} color="#94a3b8" />
              <Text style={styles.label}>Auto-Print on Save</Text>
            </View>
            <Switch
              value={settings.auto_print}
              onValueChange={(value) => setSettings(prev => ({ ...prev, auto_print: value }))}
              trackColor={{ false: '#16213e', true: '#4ecca3' }}
              thumbColor={settings.auto_print ? '#fff' : '#64748b'}
            />
          </View>
        </View>

        {/* App Info */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Ionicons name="information-circle" size={24} color="#4ecca3" />
            <Text style={styles.sectionTitle}>App Information</Text>
          </View>

          <View style={styles.infoCard}>
            <InfoRow label="App Name" value="Mayuri Weigh Bridge" />
            <InfoRow label="Version" value="1.0.0" />
            <InfoRow label="Platform" value="Expo React Native" />
            <InfoRow label="Backend" value="FastAPI + MongoDB" />
          </View>
        </View>

        {/* Save Button */}
        <TouchableOpacity
          style={[styles.saveButton, saving && styles.saveButtonDisabled]}
          onPress={handleSave}
          disabled={saving}
        >
          {saving ? (
            <ActivityIndicator color="#1a1a2e" />
          ) : (
            <>
              <Ionicons name="save" size={20} color="#1a1a2e" />
              <Text style={styles.saveButtonText}>SAVE SETTINGS</Text>
            </>
          )}
        </TouchableOpacity>

        <View style={{ height: 32 }} />
      </ScrollView>
    </View>
  );
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.infoRow}>
      <Text style={styles.infoLabel}>{label}</Text>
      <Text style={styles.infoValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0f0f1e',
  },
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#0f0f1e',
  },
  content: {
    flex: 1,
    padding: 16,
  },
  section: {
    marginBottom: 24,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#fff',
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
  textArea: {
    height: 80,
    textAlignVertical: 'top',
  },
  unitSelector: {
    flexDirection: 'row',
    gap: 8,
  },
  unitButton: {
    flex: 1,
    paddingVertical: 12,
    backgroundColor: '#1a1a2e',
    borderRadius: 10,
    borderWidth: 2,
    borderColor: '#16213e',
    alignItems: 'center',
  },
  unitButtonActive: {
    backgroundColor: 'rgba(78, 204, 163, 0.15)',
    borderColor: '#4ecca3',
  },
  unitButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#94a3b8',
  },
  unitButtonTextActive: {
    color: '#4ecca3',
  },
  switchRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#1a1a2e',
    padding: 16,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: '#16213e',
  },
  switchLabel: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  infoCard: {
    backgroundColor: '#1a1a2e',
    borderRadius: 12,
    padding: 16,
    borderWidth: 2,
    borderColor: '#16213e',
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#16213e',
  },
  infoLabel: {
    fontSize: 14,
    color: '#94a3b8',
  },
  infoValue: {
    fontSize: 14,
    fontWeight: '600',
    color: '#fff',
  },
  saveButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#4ecca3',
    paddingVertical: 16,
    borderRadius: 12,
    gap: 8,
  },
  saveButtonDisabled: {
    opacity: 0.5,
  },
  saveButtonText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#1a1a2e',
    letterSpacing: 0.5,
  },
});