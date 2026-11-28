import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronDown, ChevronUp, LogOut, Package, User } from 'lucide-react';
import { useAccountOrders } from '../hooks/useWooCommerce';
import { useSeo } from '../hooks/useSeo';
import { authApi } from '../services/api';
import { useAuthStore } from '../store/authStore';
import type { WCOrder } from '../types/woocommerce';
import { formatCurrencyAmount, normalizeCurrency } from '../lib/currency';
import { useCurrencyStore } from '../store/currencyStore';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../components/ui/Tabs';

export function AccountPage() {
  const { user, authenticated, initialized, setUser, logout } = useAuthStore();
  const activeCurrency = useCurrencyStore((s) => s.currency);

  const [authTab, setAuthTab] = useState<'login' | 'register' | 'forgot'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [resetToken, setResetToken] = useState('');
  const [resetNewPassword, setResetNewPassword] = useState('');
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState('');
  const [authMessage, setAuthMessage] = useState('');

  // Profile editor state
  const [profileFirst, setProfileFirst] = useState('');
  const [profileLast, setProfileLast] = useState('');
  const [billingAddr, setBillingAddr] = useState({
    address_1: '',
    city: '',
    state: '',
    postcode: '',
    country: 'US',
    phone: '',
  });
  const [shippingAddr, setShippingAddr] = useState({
    address_1: '',
    city: '',
    state: '',
    postcode: '',
    country: 'US',
  });
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileMsg, setProfileMsg] = useState('');

  const [expandedOrderId, setExpandedOrderId] = useState<number | null>(null);
  const { data: ordersData, isLoading: ordersLoading } = useAccountOrders(authenticated);

  useSeo({
    title: authenticated ? 'My Account' : 'Sign In & Registration',
    description: 'Manage your profile, saved shipping addresses, and live WooCommerce order history.',
  });

  useEffect(() => {
    if (user) {
      setProfileFirst(user.first_name || '');
      setProfileLast(user.last_name || '');
      setBillingAddr({
        address_1: user.billing?.address_1 || '',
        city: user.billing?.city || '',
        state: user.billing?.state || '',
        postcode: user.billing?.postcode || '',
        country: user.billing?.country || 'US',
        phone: user.billing?.phone || '',
      });
      setShippingAddr({
        address_1: user.shipping?.address_1 || '',
        city: user.shipping?.city || '',
        state: user.shipping?.state || '',
        postcode: user.shipping?.postcode || '',
        country: user.shipping?.country || 'US',
      });
    }
  }, [user]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setAuthLoading(true);
    try {
      const res = await authApi.login(email, password);
      setUser(res.user);
    } catch (err) {
      setAuthError((err as Error).message || 'Sign in failed.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setAuthLoading(true);
    try {
      const res = await authApi.register({ email, password, firstName, lastName });
      setUser(res.user);
    } catch (err) {
      setAuthError((err as Error).message || 'Registration failed.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleForgot = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setAuthMessage('');
    setAuthLoading(true);
    try {
      const res = await authApi.forgotPassword(email);
      setAuthMessage(res.message);
    } catch (err) {
      setAuthError((err as Error).message || 'Request failed.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setAuthMessage('');
    setAuthLoading(true);
    try {
      const res = await authApi.resetPassword({
        email,
        token: resetToken,
        newPassword: resetNewPassword,
      });
      setAuthMessage(res.message);
      setAuthTab('login');
    } catch (err) {
      setAuthError((err as Error).message || 'Password reset failed.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileSaving(true);
    setProfileMsg('');
    try {
      const res = await authApi.updateProfile({
        first_name: profileFirst,
        last_name: profileLast,
        billing: {
          ...billingAddr,
          first_name: profileFirst,
          last_name: profileLast,
          email: user?.email || '',
        },
        shipping: {
          ...shippingAddr,
          first_name: profileFirst,
          last_name: profileLast,
        },
      });
      setUser(res.user);
      setProfileMsg('Profile and saved addresses updated in WooCommerce.');
    } catch (err) {
      setProfileMsg((err as Error).message || 'Could not update profile.');
    } finally {
      setProfileSaving(false);
    }
  };

  if (!initialized) {
    return (
      <div className="mx-auto max-w-md px-4 py-24 text-center text-sm text-zinc-500">
        Verifying session...
      </div>
    );
  }

  if (!authenticated || !user) {
    return (
      <div className="mx-auto max-w-md px-4 py-16">
        <div className="bg-white border border-zinc-200 p-8 rounded-sm space-y-6">
          <div className="space-y-1">
            <p className="text-xs uppercase tracking-[0.14em] text-zinc-500">Client Portal</p>
            <h1 className="font-editorial text-3xl font-semibold text-[#0F172A]">
              {authTab === 'login'
                ? 'Sign In'
                : authTab === 'register'
                  ? 'Create Account'
                  : 'Reset Password'}
            </h1>
          </div>

          <div className="flex border-b border-zinc-200 text-xs font-medium">
            <button
              type="button"
              onClick={() => {
                setAuthTab('login');
                setAuthError('');
              }}
              className={`pb-2.5 pr-4 border-b-2 cursor-pointer ${
                authTab === 'login'
                  ? 'border-[#141414] text-[#141414]'
                  : 'border-transparent text-zinc-500'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setAuthTab('register');
                setAuthError('');
              }}
              className={`pb-2.5 px-4 border-b-2 cursor-pointer ${
                authTab === 'register'
                  ? 'border-[#141414] text-[#141414]'
                  : 'border-transparent text-zinc-500'
              }`}
            >
              Register
            </button>
            <button
              type="button"
              onClick={() => {
                setAuthTab('forgot');
                setAuthError('');
              }}
              className={`pb-2.5 pl-4 border-b-2 cursor-pointer ${
                authTab === 'forgot'
                  ? 'border-[#141414] text-[#141414]'
                  : 'border-transparent text-zinc-500'
              }`}
            >
              Forgot Password
            </button>
          </div>

          {authError && (
            <p className="text-xs text-red-700 bg-red-50 border border-red-200 p-3 rounded-sm">
              {authError}
            </p>
          )}
          {authMessage && (
            <p className="text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 p-3 rounded-sm">
              {authMessage}
            </p>
          )}

          {authTab === 'login' && (
            <form onSubmit={handleLogin} className="space-y-4">
              <Input
                required
                type="email"
                placeholder="Email address"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
              <Input
                required
                type="password"
                placeholder="Password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              <Button type="submit" className="w-full" disabled={authLoading}>
                {authLoading ? 'Signing In...' : 'Sign In'}
              </Button>
            </form>
          )}

          {authTab === 'register' && (
            <form onSubmit={handleRegister} className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <Input
                  required
                  placeholder="First Name"
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                />
                <Input
                  required
                  placeholder="Last Name"
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                />
              </div>
              <Input
                required
                type="email"
                placeholder="Email address"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
              <Input
                required
                minLength={8}
                type="password"
                placeholder="Password (min 8 characters)"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              <Button type="submit" className="w-full" disabled={authLoading}>
                {authLoading ? 'Creating Account...' : 'Create Account'}
              </Button>
            </form>
          )}

          {authTab === 'forgot' && (
            <div className="space-y-6">
              <form onSubmit={handleForgot} className="space-y-3">
                <Input
                  required
                  type="email"
                  placeholder="Account email address"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
                <Button type="submit" variant="outline" className="w-full" disabled={authLoading}>
                  Request Reset Token
                </Button>
              </form>

              <form onSubmit={handleReset} className="space-y-3 pt-4 border-t border-zinc-200">
                <p className="text-xs font-medium text-zinc-700">
                  Already have a reset token?
                </p>
                <Input
                  required
                  placeholder="Reset Token"
                  value={resetToken}
                  onChange={(e) => setResetToken(e.target.value)}
                />
                <Input
                  required
                  minLength={8}
                  type="password"
                  placeholder="New Password"
                  value={resetNewPassword}
                  onChange={(e) => setResetNewPassword(e.target.value)}
                />
                <Button type="submit" className="w-full" disabled={authLoading}>
                  Set New Password
                </Button>
              </form>
            </div>
          )}
        </div>
      </div>
    );
  }

  const orders: WCOrder[] = ordersData?.orders || [];

  return (
    <div className="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8 py-12 lg:py-16">
      <div className="pb-8 mb-8 border-b border-zinc-200 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1">
          <p className="text-xs uppercase tracking-[0.14em] text-zinc-500">Client Account</p>
          <h1 className="font-editorial text-4xl font-semibold text-[#0F172A]">
            Welcome, {user.first_name || user.email}
          </h1>
          <p className="text-sm text-zinc-600">{user.email}</p>
        </div>

        <Button variant="outline" size="sm" onClick={logout}>
          <LogOut className="h-3.5 w-3.5" />
          Sign Out
        </Button>
      </div>

      <Tabs defaultValue="orders">
        <TabsList>
          <TabsTrigger value="orders">
            <Package className="h-4 w-4 mr-2" />
            Order History ({orders.length})
          </TabsTrigger>
          <TabsTrigger value="profile">
            <User className="h-4 w-4 mr-2" />
            Profile &amp; Saved Addresses
          </TabsTrigger>
        </TabsList>

        <TabsContent value="orders">
          {ordersLoading ? (
            <p className="text-sm text-zinc-500">Loading your WooCommerce orders...</p>
          ) : orders.length === 0 ? (
            <div className="bg-white border border-zinc-200 p-12 rounded-sm text-center space-y-3">
              <p className="font-editorial text-2xl font-semibold">No orders placed yet</p>
              <Button asChild variant="outline">
                <Link to="/shop">Browse Collection</Link>
              </Button>
            </div>
          ) : (
            <div className="space-y-4">
              {orders.map((order) => {
                const isExpanded = expandedOrderId === order.id;
                return (
                  <div
                    key={order.id}
                    className="bg-white border border-zinc-200 rounded-sm overflow-hidden"
                  >
                    <button
                      type="button"
                      onClick={() => setExpandedOrderId(isExpanded ? null : order.id)}
                      className="w-full p-5 flex flex-wrap items-center justify-between gap-4 text-left hover:bg-zinc-50 transition-colors cursor-pointer"
                    >
                      <div className="space-y-1">
                        <p className="text-sm font-semibold text-[#0F172A]">
                          Order #{order.number}
                        </p>
                        <p className="text-xs text-zinc-500 tabular-nums">
                          {new Date(order.date_created).toLocaleDateString()} ·{' '}
                          <span className="capitalize">{order.status}</span>
                        </p>
                      </div>

                      <div className="flex items-center gap-4">
                        <span className="text-sm font-semibold text-[#141414] tabular-nums">
                          {formatCurrencyAmount(
                            order.total,
                            normalizeCurrency(order.currency, activeCurrency),
                            true
                          )}
                        </span>
                        {isExpanded ? (
                          <ChevronUp className="h-4 w-4 text-zinc-400" />
                        ) : (
                          <ChevronDown className="h-4 w-4 text-zinc-400" />
                        )}
                      </div>
                    </button>

                    {isExpanded && (
                      <div className="border-t border-zinc-200 p-5 bg-[#FAFAFA] space-y-4 text-sm">
                        <div className="space-y-2">
                          {order.line_items.map((item) => (
                            <div key={item.id} className="flex justify-between">
                              <span>
                                {item.name} × {item.quantity}
                              </span>
                              <span className="font-medium tabular-nums">
                                {formatCurrencyAmount(
                                  item.total,
                                  normalizeCurrency(order.currency, activeCurrency),
                                  true
                                )}
                              </span>
                            </div>
                          ))}
                        </div>
                        <div className="pt-3 border-t border-zinc-200 grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs text-zinc-600">
                          <div>
                            <strong className="text-[#0F172A] block mb-1">Shipping To</strong>
                            <p>
                              {order.shipping.address_1}, {order.shipping.city}{' '}
                              {order.shipping.postcode}
                            </p>
                          </div>
                          <div className="sm:text-right">
                            <strong className="text-[#0F172A] block mb-1">Payment Method</strong>
                            <p>{order.payment_method_title}</p>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </TabsContent>

        <TabsContent value="profile">
          <form
            onSubmit={handleSaveProfile}
            className="bg-white border border-zinc-200 p-6 sm:p-8 rounded-sm max-w-3xl space-y-8"
          >
            <div className="space-y-4">
              <h2 className="font-editorial text-2xl font-semibold text-[#0F172A]">
                Personal Details
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Input
                  placeholder="First Name"
                  value={profileFirst}
                  onChange={(e) => setProfileFirst(e.target.value)}
                />
                <Input
                  placeholder="Last Name"
                  value={profileLast}
                  onChange={(e) => setProfileLast(e.target.value)}
                />
              </div>
            </div>

            <div className="space-y-4 pt-4 border-t border-zinc-200">
              <h2 className="font-editorial text-2xl font-semibold text-[#0F172A]">
                Saved Billing Address
              </h2>
              <Input
                placeholder="Street Address"
                value={billingAddr.address_1}
                onChange={(e) => setBillingAddr({ ...billingAddr, address_1: e.target.value })}
              />
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <Input
                  placeholder="City"
                  value={billingAddr.city}
                  onChange={(e) => setBillingAddr({ ...billingAddr, city: e.target.value })}
                />
                <Input
                  placeholder="State"
                  value={billingAddr.state}
                  onChange={(e) => setBillingAddr({ ...billingAddr, state: e.target.value })}
                />
                <Input
                  placeholder="Postal Code"
                  value={billingAddr.postcode}
                  onChange={(e) => setBillingAddr({ ...billingAddr, postcode: e.target.value })}
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Input
                  placeholder="Country (e.g. US)"
                  value={billingAddr.country}
                  onChange={(e) =>
                    setBillingAddr({ ...billingAddr, country: e.target.value.toUpperCase() })
                  }
                />
                <Input
                  placeholder="Phone"
                  value={billingAddr.phone}
                  onChange={(e) => setBillingAddr({ ...billingAddr, phone: e.target.value })}
                />
              </div>
            </div>

            <div className="space-y-4 pt-4 border-t border-zinc-200">
              <h2 className="font-editorial text-2xl font-semibold text-[#0F172A]">
                Saved Shipping Address
              </h2>
              <Input
                placeholder="Street Address"
                value={shippingAddr.address_1}
                onChange={(e) => setShippingAddr({ ...shippingAddr, address_1: e.target.value })}
              />
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <Input
                  placeholder="City"
                  value={shippingAddr.city}
                  onChange={(e) => setShippingAddr({ ...shippingAddr, city: e.target.value })}
                />
                <Input
                  placeholder="State"
                  value={shippingAddr.state}
                  onChange={(e) => setShippingAddr({ ...shippingAddr, state: e.target.value })}
                />
                <Input
                  placeholder="Postal Code"
                  value={shippingAddr.postcode}
                  onChange={(e) => setShippingAddr({ ...shippingAddr, postcode: e.target.value })}
                />
              </div>
            </div>

            {profileMsg && <p className="text-xs text-[#0A1D37] font-medium">{profileMsg}</p>}

            <Button type="submit" disabled={profileSaving}>
              {profileSaving ? 'Saving...' : 'Save Account Settings'}
            </Button>
          </form>
        </TabsContent>
      </Tabs>
    </div>
  );
}
