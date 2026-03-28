// Simulates a real weighbridge sensor with realistic weight fluctuations
export class WeightSimulator {
  private baseWeight: number = 0;
  private targetWeight: number = 0;
  private isStabilizing: boolean = false;
  private interval: NodeJS.Timeout | null = null;
  private callbacks: Set<(weight: number, stable: boolean) => void> = new Set();

  constructor() {
    this.generateRandomWeight();
  }

  // Generate a realistic vehicle weight between 2000-25000 kg
  generateRandomWeight() {
    this.targetWeight = Math.floor(Math.random() * 23000) + 2000;
    this.baseWeight = this.targetWeight + (Math.random() * 100 - 50);
  }

  // Simulate weight reading with fluctuations
  private getFluctuatingWeight(): number {
    if (this.isStabilizing) {
      const variance = Math.random() * 10 - 5; // Small variance while stabilizing
      return Math.max(0, this.targetWeight + variance);
    }
    
    const variance = Math.random() * 50 - 25; // Larger variance when not stable
    return Math.max(0, this.baseWeight + variance);
  }

  // Start continuous weight updates
  start(callback: (weight: number, stable: boolean) => void) {
    this.callbacks.add(callback);
    
    if (this.interval) return; // Already running

    this.interval = setInterval(() => {
      const weight = this.getFluctuatingWeight();
      const stable = this.isStabilizing;
      
      this.callbacks.forEach(cb => {
        try {
          cb(weight, stable);
        } catch (error) {
          console.error('Weight callback error:', error);
        }
      });
    }, 500); // Update every 500ms
  }

  // Stop weight updates
  stop() {
    if (this.interval) {
      clearInterval(this.interval);
      this.interval = null;
    }
    this.callbacks.clear();
  }

  // Remove specific callback
  removeCallback(callback: (weight: number, stable: boolean) => void) {
    this.callbacks.delete(callback);
    
    // Stop interval if no callbacks left
    if (this.callbacks.size === 0 && this.interval) {
      clearInterval(this.interval);
      this.interval = null;
    }
  }

  // Simulate vehicle arriving on scale
  simulateVehicleArrival() {
    this.generateRandomWeight();
    this.isStabilizing = false;
    
    // After 2 seconds, start stabilizing
    setTimeout(() => {
      this.isStabilizing = true;
    }, 2000);
  }

  // Simulate vehicle leaving scale
  simulateVehicleLeaving() {
    this.targetWeight = 0;
    this.baseWeight = 0;
    this.isStabilizing = false;
  }

  // Manually set weight (for testing)
  setWeight(weight: number) {
    this.targetWeight = weight;
    this.baseWeight = weight;
    this.isStabilizing = true;
  }

  // Zero the scale
  zero() {
    this.targetWeight = 0;
    this.baseWeight = 0;
    this.isStabilizing = true;
  }

  // Tare the scale
  tare() {
    const currentWeight = this.getFluctuatingWeight();
    this.targetWeight = 0;
    this.baseWeight = 0;
    this.isStabilizing = true;
    return currentWeight;
  }

  getCurrentWeight(): number {
    return this.getFluctuatingWeight();
  }

  isStable(): boolean {
    return this.isStabilizing;
  }

  // Clean up
  destroy() {
    this.stop();
    this.callbacks.clear();
  }
}

// Global instance
export const weightSimulator = new WeightSimulator();
