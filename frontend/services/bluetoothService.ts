import { Platform, PermissionsAndroid, Alert } from 'react-native';
import RNBluetoothClassic, {
  BluetoothDevice,
  BluetoothEventSubscription,
} from 'react-native-bluetooth-classic';

// RS232 Frame Formats for common weighbridge protocols
export enum RS232FrameFormat {
  // Standard format: ST,GS,NNNNNN.NNkg (e.g., ST,GS,012345.67kg)
  STANDARD = 'STANDARD',
  // CSV format: weight in kg (e.g., 12345.67)
  CSV_WEIGHT = 'CSV_WEIGHT',
  // Custom regex pattern
  CUSTOM = 'CUSTOM',
}

export interface BluetoothConfig {
  baudRate: number;
  dataBits: 7 | 8;
  stopBits: 1 | 2;
  parity: 'none' | 'even' | 'odd';
  frameFormat: RS232FrameFormat;
  customRegex?: string;
}

export interface WeighbridgeData {
  weight: number;
  unit: string;
  stable: boolean;
  raw: string;
  timestamp: Date;
}

class BluetoothService {
  private device: BluetoothDevice | null = null;
  private dataSubscription: BluetoothEventSubscription | null = null;
  private onDataCallback: ((data: WeighbridgeData) => void) | null = null;
  private config: BluetoothConfig = {
    baudRate: 9600,
    dataBits: 8,
    stopBits: 1,
    parity: 'none',
    frameFormat: RS232FrameFormat.STANDARD,
  };

  // Request Bluetooth permissions (Android)
  async requestPermissions(): Promise<boolean> {
    if (Platform.OS === 'android') {
      try {
        const granted = await PermissionsAndroid.requestMultiple([
          PermissionsAndroid.PERMISSIONS.BLUETOOTH_SCAN,
          PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT,
          PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
        ]);

        return (
          granted['android.permission.BLUETOOTH_SCAN'] === 'granted' &&
          granted['android.permission.BLUETOOTH_CONNECT'] === 'granted' &&
          granted['android.permission.ACCESS_FINE_LOCATION'] === 'granted'
        );
      } catch (err) {
        console.error('Permission error:', err);
        return false;
      }
    }
    return true; // iOS handles permissions automatically
  }

  // Check if Bluetooth is enabled
  async isEnabled(): Promise<boolean> {
    try {
      return await RNBluetoothClassic.isBluetoothEnabled();
    } catch (error) {
      console.error('Error checking Bluetooth status:', error);
      return false;
    }
  }

  // Request to enable Bluetooth
  async requestEnable(): Promise<boolean> {
    try {
      return await RNBluetoothClassic.requestBluetoothEnabled();
    } catch (error) {
      console.error('Error enabling Bluetooth:', error);
      return false;
    }
  }

  // Scan for paired/bonded devices
  async scanPairedDevices(): Promise<BluetoothDevice[]> {
    try {
      const hasPermissions = await this.requestPermissions();
      if (!hasPermissions) {
        Alert.alert('Error', 'Bluetooth permissions not granted');
        return [];
      }

      const enabled = await this.isEnabled();
      if (!enabled) {
        const requested = await this.requestEnable();
        if (!requested) {
          Alert.alert('Error', 'Bluetooth is not enabled');
          return [];
        }
      }

      const devices = await RNBluetoothClassic.getBondedDevices();
      return devices;
    } catch (error) {
      console.error('Error scanning devices:', error);
      Alert.alert('Error', 'Failed to scan for devices');
      return [];
    }
  }

  // Discover unpaired devices
  async discoverUnpairedDevices(): Promise<BluetoothDevice[]> {
    try {
      const hasPermissions = await this.requestPermissions();
      if (!hasPermissions) {
        return [];
      }

      const devices = await RNBluetoothClassic.startDiscovery();
      return devices || [];
    } catch (error) {
      console.error('Error discovering devices:', error);
      return [];
    }
  }

  // Connect to a device
  async connect(device: BluetoothDevice): Promise<boolean> {
    try {
      if (this.device && this.device.id === device.id) {
        const isConnected = await this.device.isConnected();
        if (isConnected) {
          return true;
        }
      }

      await this.disconnect(); // Disconnect any existing connection

      const connected = await device.connect();
      if (connected) {
        this.device = device;
        this.startListening();
        return true;
      }
      return false;
    } catch (error) {
      console.error('Connection error:', error);
      Alert.alert('Error', `Failed to connect: ${(error as Error).message}`);
      return false;
    }
  }

  // Disconnect from device
  async disconnect(): Promise<void> {
    try {
      if (this.dataSubscription) {
        this.dataSubscription.remove();
        this.dataSubscription = null;
      }

      if (this.device) {
        await this.device.disconnect();
        this.device = null;
      }
    } catch (error) {
      console.error('Disconnect error:', error);
    }
  }

  // Check connection status
  async isConnected(): Promise<boolean> {
    try {
      if (!this.device) return false;
      return await this.device.isConnected();
    } catch (error) {
      return false;
    }
  }

  // Get connected device
  getConnectedDevice(): BluetoothDevice | null {
    return this.device;
  }

  // Update configuration
  setConfig(config: Partial<BluetoothConfig>) {
    this.config = { ...this.config, ...config };
  }

  // Start listening for weight data
  private startListening() {
    if (!this.device) return;

    this.dataSubscription = this.device.onDataReceived((data) => {
      try {
        const parsedData = this.parseWeightData(data.data);
        if (parsedData && this.onDataCallback) {
          this.onDataCallback(parsedData);
        }
      } catch (error) {
        console.error('Error parsing data:', error);
      }
    });
  }

  // Parse weight data based on frame format
  private parseWeightData(rawData: string): WeighbridgeData | null {
    try {
      const cleaned = rawData.trim();
      
      switch (this.config.frameFormat) {
        case RS232FrameFormat.STANDARD:
          return this.parseStandardFormat(cleaned);
        
        case RS232FrameFormat.CSV_WEIGHT:
          return this.parseCSVFormat(cleaned);
        
        case RS232FrameFormat.CUSTOM:
          if (this.config.customRegex) {
            return this.parseCustomFormat(cleaned, this.config.customRegex);
          }
          break;
      }

      // Fallback: try all formats
      return (
        this.parseStandardFormat(cleaned) ||
        this.parseCSVFormat(cleaned) ||
        null
      );
    } catch (error) {
      console.error('Parse error:', error);
      return null;
    }
  }

  // Parse standard format: ST,GS,012345.67kg
  private parseStandardFormat(data: string): WeighbridgeData | null {
    const match = data.match(/ST,([A-Z]{2}),([\d.]+)(kg|t|lb)/i);
    if (match) {
      return {
        weight: parseFloat(match[2]),
        unit: match[3].toLowerCase(),
        stable: match[1] === 'GS', // GS = Gross Stable
        raw: data,
        timestamp: new Date(),
      };
    }
    return null;
  }

  // Parse CSV format: 12345.67
  private parseCSVFormat(data: string): WeighbridgeData | null {
    const match = data.match(/([\d.]+)/);
    if (match) {
      return {
        weight: parseFloat(match[1]),
        unit: 'kg',
        stable: true, // Assume stable if data is received
        raw: data,
        timestamp: new Date(),
      };
    }
    return null;
  }

  // Parse custom format using regex
  private parseCustomFormat(data: string, regex: string): WeighbridgeData | null {
    try {
      const match = data.match(new RegExp(regex));
      if (match && match[1]) {
        return {
          weight: parseFloat(match[1]),
          unit: match[2] || 'kg',
          stable: true,
          raw: data,
          timestamp: new Date(),
        };
      }
    } catch (error) {
      console.error('Custom regex error:', error);
    }
    return null;
  }

  // Set callback for weight data
  onWeightData(callback: (data: WeighbridgeData) => void) {
    this.onDataCallback = callback;
  }

  // Send command to weighbridge (if supported)
  async sendCommand(command: string): Promise<boolean> {
    try {
      if (!this.device) return false;
      const sent = await this.device.write(command);
      return sent;
    } catch (error) {
      console.error('Send command error:', error);
      return false;
    }
  }
}

export const bluetoothService = new BluetoothService();
