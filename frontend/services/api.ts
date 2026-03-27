const API_URL = process.env.EXPO_PUBLIC_BACKEND_URL + '/api';

export const api = {
  // Weighment Records
  async createWeighment(data: any) {
    const response = await fetch(`${API_URL}/weighments`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    if (!response.ok) throw new Error('Failed to create weighment');
    return response.json();
  },

  async getWeighments(filters?: any) {
    const params = new URLSearchParams();
    if (filters?.status) params.append('status', filters.status);
    if (filters?.start_date) params.append('start_date', filters.start_date);
    if (filters?.end_date) params.append('end_date', filters.end_date);
    if (filters?.commodity) params.append('commodity', filters.commodity);
    
    const response = await fetch(`${API_URL}/weighments?${params}`);
    if (!response.ok) throw new Error('Failed to fetch weighments');
    return response.json();
  },

  async getWeighmentById(id: string) {
    const response = await fetch(`${API_URL}/weighments/${id}`);
    if (!response.ok) throw new Error('Failed to fetch weighment');
    return response.json();
  },

  async getWeighmentByTicket(ticketNo: string) {
    const response = await fetch(`${API_URL}/weighments/ticket/${ticketNo}`);
    if (!response.ok) throw new Error('Ticket not found');
    return response.json();
  },

  async addWeighmentToRecord(id: string, weighment: any) {
    const response = await fetch(`${API_URL}/weighments/${id}/add-weighment`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(weighment),
    });
    if (!response.ok) throw new Error('Failed to add weighment');
    return response.json();
  },

  async deleteWeighment(id: string) {
    const response = await fetch(`${API_URL}/weighments/${id}`, {
      method: 'DELETE',
    });
    if (!response.ok) throw new Error('Failed to delete weighment');
    return response.json();
  },

  // Dashboard & Reports
  async getDashboardStats() {
    const response = await fetch(`${API_URL}/dashboard/stats`);
    if (!response.ok) throw new Error('Failed to fetch stats');
    return response.json();
  },

  async exportRecords(format: string = 'json', startDate?: string, endDate?: string) {
    const params = new URLSearchParams({ format });
    if (startDate) params.append('start_date', startDate);
    if (endDate) params.append('end_date', endDate);
    
    const response = await fetch(`${API_URL}/reports/export?${params}`);
    if (!response.ok) throw new Error('Failed to export records');
    return response.json();
  },

  // Settings
  async getSettings() {
    const response = await fetch(`${API_URL}/settings`);
    if (!response.ok) throw new Error('Failed to fetch settings');
    return response.json();
  },

  async updateSettings(settings: any) {
    const response = await fetch(`${API_URL}/settings`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(settings),
    });
    if (!response.ok) throw new Error('Failed to update settings');
    return response.json();
  },

  // Sync
  async syncPush(records: any[]) {
    const response = await fetch(`${API_URL}/sync/push`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(records),
    });
    if (!response.ok) throw new Error('Failed to push records');
    return response.json();
  },

  async syncPull(lastSync?: string) {
    const params = lastSync ? `?last_sync=${lastSync}` : '';
    const response = await fetch(`${API_URL}/sync/pull${params}`);
    if (!response.ok) throw new Error('Failed to pull records');
    return response.json();
  },
};
