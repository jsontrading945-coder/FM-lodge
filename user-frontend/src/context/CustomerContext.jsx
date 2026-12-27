import { createContext, useContext, useEffect, useState } from 'react';
import { api } from '../api';
import { storage } from '../utils/storage';

const CustomerContext = createContext(null);

export function CustomerProvider({ children }) {
  const [customer, setCustomer] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const stored = storage.get('fm_customer');
    if (stored) {
      try {
        setCustomer(JSON.parse(stored));
      } catch {
        storage.remove('fm_customer');
      }
    }
    setLoading(false);
  }, []);

  const remember = (result) => {
    setCustomer(result);
    storage.set('fm_customer', JSON.stringify(result));
    return result;
  };

  // customer_id lets a Google guest (who has no phone yet) attach one to the same account.
  const identify = async (phone_number, full_name, customer_id, password) => {
    const result = await api.identifyCustomer({ phone_number, full_name, customer_id, password });
    return result.locked ? result : remember(result);
  };

  const updateProfile = async (payload) => remember(await api.updateMe(customer.token, payload));

  const register = async (payload) => remember(await api.registerCustomer(payload));

  const loginWithGoogle = async (credential) => remember(await api.googleLogin(credential));

  const logout = () => {
    setCustomer(null);
    storage.remove('fm_customer');
  };

  return (
    <CustomerContext.Provider value={{ customer, loading, identify, register, updateProfile, loginWithGoogle, logout }}>
      {children}
    </CustomerContext.Provider>
  );
}

export function useCustomer() {
  const ctx = useContext(CustomerContext);
  if (!ctx) throw new Error('useCustomer must be used within CustomerProvider');
  return ctx;
}
