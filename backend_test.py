#!/usr/bin/env python3
"""
Mayuri Weighbridge Backend API Testing
Tests all backend endpoints as specified in the review request
"""

import requests
import json
import sys
from datetime import datetime
import uuid

# Backend URL from frontend .env
BACKEND_URL = "https://stride-hub-10.preview.emergentagent.com/api"

class WeighbridgeAPITester:
    def __init__(self):
        self.base_url = BACKEND_URL
        self.session = requests.Session()
        self.test_results = []
        self.created_weighment_id = None
        self.test_ticket_no = "WB000001"
        
    def log_result(self, test_name, success, details, response_data=None):
        """Log test result"""
        result = {
            "test": test_name,
            "success": success,
            "details": details,
            "response_data": response_data
        }
        self.test_results.append(result)
        status = "✅ PASS" if success else "❌ FAIL"
        print(f"{status} {test_name}: {details}")
        if response_data and not success:
            print(f"   Response: {response_data}")
        print()

    def test_get_settings(self):
        """Test GET /api/settings - Get company settings"""
        try:
            response = self.session.get(f"{self.base_url}/settings")
            
            if response.status_code == 200:
                data = response.json()
                # Check if it has expected fields
                expected_fields = ['company_name', 'location', 'phone', 'gst_number', 'display_unit']
                missing_fields = [field for field in expected_fields if field not in data]
                
                if not missing_fields:
                    self.log_result("GET /api/settings", True, 
                                  f"Status: {response.status_code}, Company: {data.get('company_name')}")
                else:
                    self.log_result("GET /api/settings", False, 
                                  f"Missing fields: {missing_fields}", data)
            else:
                self.log_result("GET /api/settings", False, 
                              f"Status: {response.status_code}", response.text)
                
        except Exception as e:
            self.log_result("GET /api/settings", False, f"Exception: {str(e)}")

    def test_create_weighment(self):
        """Test POST /api/weighments - Create a new weighment record"""
        try:
            payload = {
                "ticket_no": self.test_ticket_no,
                "vehicle_no": "MH12AB1234",
                "commodity": "Sand",
                "party_supplier": "Test Supplier",
                "destination": "Test Destination",
                "tyre_count": "10",
                "remarks": "Test weighment"
            }
            
            response = self.session.post(f"{self.base_url}/weighments", json=payload)
            
            if response.status_code == 200:
                data = response.json()
                if 'id' in data and data['ticket_no'] == self.test_ticket_no:
                    self.created_weighment_id = data['id']
                    self.log_result("POST /api/weighments", True, 
                                  f"Status: {response.status_code}, ID: {data['id']}")
                else:
                    self.log_result("POST /api/weighments", False, 
                                  "Missing ID or incorrect ticket_no", data)
            else:
                self.log_result("POST /api/weighments", False, 
                              f"Status: {response.status_code}", response.text)
                
        except Exception as e:
            self.log_result("POST /api/weighments", False, f"Exception: {str(e)}")

    def test_get_all_weighments(self):
        """Test GET /api/weighments - Get all weighments"""
        try:
            response = self.session.get(f"{self.base_url}/weighments")
            
            if response.status_code == 200:
                data = response.json()
                if isinstance(data, list):
                    # Check if our created weighment is in the list
                    found_our_record = any(w.get('ticket_no') == self.test_ticket_no for w in data)
                    if found_our_record:
                        self.log_result("GET /api/weighments", True, 
                                      f"Status: {response.status_code}, Count: {len(data)}, Found our record")
                    else:
                        self.log_result("GET /api/weighments", False, 
                                      f"Our created record not found in {len(data)} records")
                else:
                    self.log_result("GET /api/weighments", False, 
                                  "Response is not a list", data)
            else:
                self.log_result("GET /api/weighments", False, 
                              f"Status: {response.status_code}", response.text)
                
        except Exception as e:
            self.log_result("GET /api/weighments", False, f"Exception: {str(e)}")

    def test_get_weighment_by_ticket(self):
        """Test GET /api/weighments/ticket/{ticket_no} - Get weighment by ticket number"""
        try:
            response = self.session.get(f"{self.base_url}/weighments/ticket/{self.test_ticket_no}")
            
            if response.status_code == 200:
                data = response.json()
                if data.get('ticket_no') == self.test_ticket_no:
                    self.log_result("GET /api/weighments/ticket/{ticket_no}", True, 
                                  f"Status: {response.status_code}, Ticket: {data['ticket_no']}")
                else:
                    self.log_result("GET /api/weighments/ticket/{ticket_no}", False, 
                                  f"Wrong ticket number returned: {data.get('ticket_no')}", data)
            else:
                self.log_result("GET /api/weighments/ticket/{ticket_no}", False, 
                              f"Status: {response.status_code}", response.text)
                
        except Exception as e:
            self.log_result("GET /api/weighments/ticket/{ticket_no}", False, f"Exception: {str(e)}")

    def test_add_weighment_to_record(self):
        """Test PUT /api/weighments/{id}/add-weighment - Add a weighment to the record"""
        if not self.created_weighment_id:
            self.log_result("PUT /api/weighments/{id}/add-weighment", False, 
                          "No weighment ID available from previous test")
            return
            
        try:
            payload = {
                "weighment_id": "W123456",
                "gross": 15000.50,
                "tare": 5000.25,
                "net": 10000.25
            }
            
            response = self.session.put(
                f"{self.base_url}/weighments/{self.created_weighment_id}/add-weighment", 
                json=payload
            )
            
            if response.status_code == 200:
                data = response.json()
                if (data.get('total_net') == 10000.25 and 
                    len(data.get('weighments', [])) > 0):
                    self.log_result("PUT /api/weighments/{id}/add-weighment", True, 
                                  f"Status: {response.status_code}, Total Net: {data['total_net']}")
                else:
                    self.log_result("PUT /api/weighments/{id}/add-weighment", False, 
                                  f"Incorrect total_net or weighments count", data)
            else:
                self.log_result("PUT /api/weighments/{id}/add-weighment", False, 
                              f"Status: {response.status_code}", response.text)
                
        except Exception as e:
            self.log_result("PUT /api/weighments/{id}/add-weighment", False, f"Exception: {str(e)}")

    def test_dashboard_stats(self):
        """Test GET /api/dashboard/stats - Get dashboard statistics"""
        try:
            response = self.session.get(f"{self.base_url}/dashboard/stats")
            
            if response.status_code == 200:
                data = response.json()
                expected_fields = ['today_trips', 'today_total_net', 'avg_net_per_trip', 'pending_count']
                missing_fields = [field for field in expected_fields if field not in data]
                
                if not missing_fields:
                    self.log_result("GET /api/dashboard/stats", True, 
                                  f"Status: {response.status_code}, Today trips: {data['today_trips']}")
                else:
                    self.log_result("GET /api/dashboard/stats", False, 
                                  f"Missing fields: {missing_fields}", data)
            else:
                self.log_result("GET /api/dashboard/stats", False, 
                              f"Status: {response.status_code}", response.text)
                
        except Exception as e:
            self.log_result("GET /api/dashboard/stats", False, f"Exception: {str(e)}")

    def test_filter_pending_weighments(self):
        """Test GET /api/weighments?status=pending - Filter pending weighments"""
        try:
            response = self.session.get(f"{self.base_url}/weighments?status=pending")
            
            if response.status_code == 200:
                data = response.json()
                if isinstance(data, list):
                    # Check if all returned records have pending status
                    all_pending = all(w.get('status') == 'pending' for w in data)
                    if all_pending:
                        self.log_result("GET /api/weighments?status=pending", True, 
                                      f"Status: {response.status_code}, Pending count: {len(data)}")
                    else:
                        non_pending = [w for w in data if w.get('status') != 'pending']
                        self.log_result("GET /api/weighments?status=pending", False, 
                                      f"Found non-pending records: {len(non_pending)}")
                else:
                    self.log_result("GET /api/weighments?status=pending", False, 
                                  "Response is not a list", data)
            else:
                self.log_result("GET /api/weighments?status=pending", False, 
                              f"Status: {response.status_code}", response.text)
                
        except Exception as e:
            self.log_result("GET /api/weighments?status=pending", False, f"Exception: {str(e)}")

    def test_filter_completed_weighments(self):
        """Test GET /api/weighments?status=completed - Filter completed weighments"""
        try:
            response = self.session.get(f"{self.base_url}/weighments?status=completed")
            
            if response.status_code == 200:
                data = response.json()
                if isinstance(data, list):
                    # Check if all returned records have completed status
                    all_completed = all(w.get('status') == 'completed' for w in data)
                    if all_completed:
                        self.log_result("GET /api/weighments?status=completed", True, 
                                      f"Status: {response.status_code}, Completed count: {len(data)}")
                    else:
                        non_completed = [w for w in data if w.get('status') != 'completed']
                        self.log_result("GET /api/weighments?status=completed", False, 
                                      f"Found non-completed records: {len(non_completed)}")
                else:
                    self.log_result("GET /api/weighments?status=completed", False, 
                                  "Response is not a list", data)
            else:
                self.log_result("GET /api/weighments?status=completed", False, 
                              f"Status: {response.status_code}", response.text)
                
        except Exception as e:
            self.log_result("GET /api/weighments?status=completed", False, f"Exception: {str(e)}")

    def test_export_csv(self):
        """Test GET /api/reports/export?format=csv - Export records as CSV"""
        try:
            response = self.session.get(f"{self.base_url}/reports/export?format=csv")
            
            if response.status_code == 200:
                data = response.json()
                if (data.get('format') == 'csv' and 
                    'data' in data and 
                    isinstance(data['data'], str) and
                    'Ticket No' in data['data']):
                    self.log_result("GET /api/reports/export?format=csv", True, 
                                  f"Status: {response.status_code}, CSV data length: {len(data['data'])}")
                else:
                    self.log_result("GET /api/reports/export?format=csv", False, 
                                  "Invalid CSV format or missing data", data)
            else:
                self.log_result("GET /api/reports/export?format=csv", False, 
                              f"Status: {response.status_code}", response.text)
                
        except Exception as e:
            self.log_result("GET /api/reports/export?format=csv", False, f"Exception: {str(e)}")

    def test_sync_push(self):
        """Test POST /api/sync/push - Test sync push with array of records"""
        try:
            payload = [
                {
                    "id": str(uuid.uuid4()),
                    "ticket_no": "SYNC001",
                    "vehicle_no": "MH14CD5678",
                    "commodity": "Gravel",
                    "party_supplier": "Sync Supplier",
                    "destination": "Sync Destination",
                    "tyre_count": "12",
                    "weighments": [],
                    "total_net": 0.0,
                    "status": "pending"
                }
            ]
            
            response = self.session.post(f"{self.base_url}/sync/push", json=payload)
            
            if response.status_code == 200:
                data = response.json()
                if (data.get('count') == 1 and 
                    'message' in data and
                    'successfully' in data['message']):
                    self.log_result("POST /api/sync/push", True, 
                                  f"Status: {response.status_code}, Pushed: {data['count']} records")
                else:
                    self.log_result("POST /api/sync/push", False, 
                                  "Invalid response format", data)
            else:
                self.log_result("POST /api/sync/push", False, 
                              f"Status: {response.status_code}", response.text)
                
        except Exception as e:
            self.log_result("POST /api/sync/push", False, f"Exception: {str(e)}")

    def test_sync_pull(self):
        """Test GET /api/sync/pull - Test sync pull"""
        try:
            response = self.session.get(f"{self.base_url}/sync/pull")
            
            if response.status_code == 200:
                data = response.json()
                if ('data' in data and 
                    'count' in data and
                    isinstance(data['data'], list)):
                    self.log_result("GET /api/sync/pull", True, 
                                  f"Status: {response.status_code}, Records: {data['count']}")
                else:
                    self.log_result("GET /api/sync/pull", False, 
                                  "Invalid response format", data)
            else:
                self.log_result("GET /api/sync/pull", False, 
                              f"Status: {response.status_code}", response.text)
                
        except Exception as e:
            self.log_result("GET /api/sync/pull", False, f"Exception: {str(e)}")

    def run_all_tests(self):
        """Run all tests in sequence"""
        print("=" * 60)
        print("MAYURI WEIGHBRIDGE BACKEND API TESTING")
        print("=" * 60)
        print(f"Backend URL: {self.base_url}")
        print()
        
        # Run tests in the specified sequence
        self.test_get_settings()
        self.test_create_weighment()
        self.test_get_all_weighments()
        self.test_get_weighment_by_ticket()
        self.test_add_weighment_to_record()
        self.test_dashboard_stats()
        self.test_filter_pending_weighments()
        self.test_filter_completed_weighments()
        self.test_export_csv()
        self.test_sync_push()
        self.test_sync_pull()
        
        # Summary
        print("=" * 60)
        print("TEST SUMMARY")
        print("=" * 60)
        
        passed = sum(1 for result in self.test_results if result['success'])
        total = len(self.test_results)
        
        print(f"Total Tests: {total}")
        print(f"Passed: {passed}")
        print(f"Failed: {total - passed}")
        print(f"Success Rate: {(passed/total)*100:.1f}%")
        
        if total - passed > 0:
            print("\nFAILED TESTS:")
            for result in self.test_results:
                if not result['success']:
                    print(f"❌ {result['test']}: {result['details']}")
        
        return passed == total

if __name__ == "__main__":
    tester = WeighbridgeAPITester()
    success = tester.run_all_tests()
    sys.exit(0 if success else 1)