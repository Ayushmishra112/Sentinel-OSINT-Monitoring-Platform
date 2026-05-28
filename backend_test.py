import requests
import sys
import json
from datetime import datetime

class SentinelAPITester:
    def __init__(self, base_url="http://localhost:8000"):
        self.base_url = base_url
        self.tests_run = 0
        self.tests_passed = 0
        self.tests_failed = 0

    def run_test(self, name, method, endpoint, expected_status, data=None, timeout=30):
        """Run a single API test"""
        url = f"{self.base_url}/{endpoint}"
        headers = {'Content-Type': 'application/json'}

        self.tests_run += 1
        print(f"\n{'='*70}")
        print(f"🔍 Test {self.tests_run}: {name}")
        print(f"{'='*70}")
        print(f"URL: {url}")
        print(f"Method: {method}")
        if data:
            print(f"Payload: {json.dumps(data, indent=2)[:200]}...")
        
        try:
            if method == 'GET':
                response = requests.get(url, headers=headers, timeout=timeout)
            elif method == 'POST':
                response = requests.post(url, json=data, headers=headers, timeout=timeout)

            print(f"Response Status: {response.status_code}")
            
            success = response.status_code == expected_status
            if success:
                self.tests_passed += 1
                print(f"✅ PASSED - Status: {response.status_code}")
                try:
                    response_data = response.json()
                    print(f"Response preview: {json.dumps(response_data, indent=2)[:300]}...")
                    return True, response_data
                except:
                    return True, {}
            else:
                self.tests_failed += 1
                print(f"❌ FAILED - Expected {expected_status}, got {response.status_code}")
                try:
                    print(f"Response: {response.text[:500]}")
                except:
                    pass
                return False, {}

        except requests.exceptions.Timeout:
            self.tests_failed += 1
            print(f"❌ FAILED - Request timed out after {timeout}s")
            return False, {}
        except Exception as e:
            self.tests_failed += 1
            print(f"❌ FAILED - Error: {str(e)}")
            return False, {}

    def test_root(self):
        """Test root endpoint"""
        return self.run_test("Root Endpoint", "GET", "api/", 200)

    def test_intel_generate(self):
        """Test LLM intel generation endpoint"""
        payload = {
            "hotspot_id": "taiwan-strait",
            "region": "Taiwan Strait",
            "region_descriptor": "Indo-Pacific",
            "attention_score": 92.4,
            "delta_pct": 18.2,
            "confidence": 0.87,
            "threat_tier": "ELEVATED",
            "tags": ["Maritime Density Spike"],
            "sources": [
                {"name": "Satellite Anomaly", "value": 78, "unit": "%"}
            ],
            "recent_events": ["UHF chatter spike"]
        }
        
        success, response = self.run_test(
            "Intel Generation (LLM)",
            "POST",
            "api/intel/generate",
            200,
            data=payload,
            timeout=30
        )
        
        if success and response:
            # Validate response structure
            required_fields = ['hotspot_id', 'headline', 'body', 'rationale', 
                             'extended_rationale', 'historical_analogs', 'model', 'generated_at']
            missing_fields = [f for f in required_fields if f not in response]
            
            if missing_fields:
                print(f"⚠️  WARNING: Missing fields in response: {missing_fields}")
                return False, response
            
            # Validate field types
            if not isinstance(response.get('body'), list):
                print(f"⚠️  WARNING: 'body' should be a list, got {type(response.get('body'))}")
            elif len(response.get('body', [])) == 0:
                print(f"⚠️  WARNING: 'body' array is empty")
            else:
                print(f"✓ Body has {len(response['body'])} items")
            
            if not isinstance(response.get('rationale'), list):
                print(f"⚠️  WARNING: 'rationale' should be a list")
            elif len(response.get('rationale', [])) == 0:
                print(f"⚠️  WARNING: 'rationale' array is empty")
            else:
                print(f"✓ Rationale has {len(response['rationale'])} items")
            
            if not isinstance(response.get('extended_rationale'), list):
                print(f"⚠️  WARNING: 'extended_rationale' should be a list")
            else:
                print(f"✓ Extended rationale has {len(response.get('extended_rationale', []))} items")
            
            if not isinstance(response.get('historical_analogs'), list):
                print(f"⚠️  WARNING: 'historical_analogs' should be a list")
            else:
                print(f"✓ Historical analogs has {len(response.get('historical_analogs', []))} items")
            
            print(f"✓ Model: {response.get('model', 'N/A')}")
            print(f"✓ Hotspot ID: {response.get('hotspot_id', 'N/A')}")
            print(f"✓ Headline: {response.get('headline', 'N/A')[:100]}...")
            
        return success, response

    def print_summary(self):
        """Print test summary"""
        print(f"\n{'='*70}")
        print(f"📊 TEST SUMMARY")
        print(f"{'='*70}")
        print(f"Total Tests: {self.tests_run}")
        print(f"✅ Passed: {self.tests_passed}")
        print(f"❌ Failed: {self.tests_failed}")
        print(f"Success Rate: {(self.tests_passed/self.tests_run*100) if self.tests_run > 0 else 0:.1f}%")
        print(f"{'='*70}\n")

def main():
    print("="*70)
    print("SENTINEL PHASE 3 - BACKEND API TESTING")
    print("="*70)
    
    tester = SentinelAPITester()
    
    # Test root endpoint
    tester.test_root()
    
    # Test intel generation (main Phase 3 feature)
    tester.test_intel_generate()
    
    # Print summary
    tester.print_summary()
    
    return 0 if tester.tests_failed == 0 else 1

if __name__ == "__main__":
    sys.exit(main())
