import React, { useState, useMemo } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  Modal,
  Share,
  Alert,
  Platform,
} from 'react-native';
import {
  FileText,
  Printer,
  Search,
  X,
  Phone,
  Wallet,
  CheckCircle2,
  AlertTriangle,
  SlidersHorizontal,
} from 'lucide-react-native';
import { OWNER_THEME } from './ownerTheme';

export interface KhataAccount {
  id: string;
  name: string;
  zone: string;
  phone: string;
  bottlesAtHome: number;
  monthlyBottles: number;
  balanceDue: number;
  status?: 'pending' | 'active' | 'none';
  creditLimit?: number | null;
}

interface OwnerKhataScreenProps {
  plantName: string;
  rate19L: number;
  accounts: KhataAccount[];
  onRecordPayment: (id: string, amount: number) => void;
  onPersistPayment?: (id: string, amount: number) => void | Promise<void>;
  onApproveKhata?: (id: string) => void | Promise<void>;
  onSetThreshold?: (id: string, limit: number | null) => void | Promise<void>;
}

function isNearOrAtThreshold(balanceDue: number, limit?: number | null): boolean {
  if (!limit || limit <= 0 || balanceDue <= 0) return false;
  const softWarningAt = limit * 0.9;
  return balanceDue >= softWarningAt;
}

export function OwnerKhataScreen({
  plantName,
  rate19L,
  accounts,
  onRecordPayment,
  onPersistPayment,
  onApproveKhata,
  onSetThreshold,
}: OwnerKhataScreenProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [onlyUnpaid, setOnlyUnpaid] = useState(false);
  const [invoiceText, setInvoiceText] = useState<string | null>(null);

  const [paymentTarget, setPaymentTarget] = useState<KhataAccount | null>(null);
  const [paymentAmountText, setPaymentAmountText] = useState('');

  const [thresholdTarget, setThresholdTarget] = useState<KhataAccount | null>(null);
  const [thresholdText, setThresholdText] = useState('');

  // Only show accounts that are actively enrolled or awaiting approval.
  // Accounts with status === 'none' (cancelled / never opened) are excluded.
  const visibleAccounts = useMemo(
    () =>
      accounts.filter(
        (acc) => acc.status === 'active' || acc.status === 'pending'
      ),
    [accounts]
  );

  const totalPendingDues = useMemo(
    () =>
      visibleAccounts.reduce((sum, acc) => sum + Math.max(0, acc.balanceDue), 0),
    [visibleAccounts]
  );

  const totalCustodyBottles = useMemo(
    () =>
      visibleAccounts.reduce(
        (sum, acc) => sum + Math.max(0, acc.bottlesAtHome),
        0
      ),
    [visibleAccounts]
  );

  const filteredAccounts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return visibleAccounts.filter((acc) => {
      if (onlyUnpaid && acc.balanceDue <= 0) return false;
      if (!q) return true;
      return (
        acc.name.toLowerCase().includes(q) ||
        acc.zone.toLowerCase().includes(q) ||
        acc.phone.toLowerCase().includes(q)
      );
    });
  }, [visibleAccounts, searchQuery, onlyUnpaid]);

  const buildCustomerInvoice = (c: KhataAccount) => {
    const unitRate = rate19L || 120;
    const subtotal = c.monthlyBottles * unitRate;
    setInvoiceText(
      [
        `INVOICE — ${plantName}`,
        `Customer: ${c.name} (${c.phone})`,
        `Zone: ${c.zone}`,
        `Monthly Refills: ${c.monthlyBottles} × Rs. ${unitRate} = Rs. ${subtotal.toLocaleString()}`,
        `Bottles in Custody: ${c.bottlesAtHome}`,
        `Balance Due: Rs. ${c.balanceDue.toLocaleString()}`,
        c.creditLimit ? `Credit Limit: Rs. ${c.creditLimit.toLocaleString()}` : null,
      ]
        .filter(Boolean)
        .join('\n')
    );
  };

  const buildMonthlySalesSummary = () => {
    const unitRate = rate19L || 120;
    const totalBottles = visibleAccounts.reduce((s, c) => s + c.monthlyBottles, 0);
    const totalSales = totalBottles * unitRate;
    const totalDues = visibleAccounts.reduce((s, c) => s + c.balanceDue, 0);
    setInvoiceText(
      [
        `MONTHLY SALES REPORT — ${plantName}`,
        `Total 19L Bottles Sold: ${totalBottles}`,
        `Estimated Sales: Rs. ${totalSales.toLocaleString()}`,
        `Pending Khata Dues: Rs. ${totalDues.toLocaleString()}`,
      ].join('\n')
    );
  };

  const handlePrintShare = async () => {
    if (!invoiceText) return;
    try {
      await Share.share({
        message: invoiceText,
        title: `${plantName} Invoice`,
      });
    } catch {
      if (Platform.OS === 'web') {
        setInvoiceText(invoiceText);
      } else {
        Alert.alert('Invoice Ready', invoiceText);
      }
    }
  };

  const openPaymentModal = (acc: KhataAccount) => {
    setPaymentTarget(acc);
    setPaymentAmountText(String(Math.min(1000, acc.balanceDue)));
  };

  const handleConfirmPayment = () => {
    if (!paymentTarget) return;
    const numeric = Math.max(
      0,
      Number(paymentAmountText.replace(/[^0-9]/g, '')) || 0
    );
    if (numeric > 0) {
      onRecordPayment(paymentTarget.id, numeric);
      void onPersistPayment?.(paymentTarget.id, numeric);
    }
    setPaymentTarget(null);
    setPaymentAmountText('');
  };

  const openThresholdModal = (acc: KhataAccount) => {
    setThresholdTarget(acc);
    setThresholdText(acc.creditLimit ? String(acc.creditLimit) : '2000');
  };

  const handleSaveThreshold = () => {
    if (!thresholdTarget) return;
    const cleaned = thresholdText.replace(/[^0-9]/g, '');
    const parsed = cleaned ? Number(cleaned) : 0;
    const nextLimit = parsed > 0 ? parsed : null;
    void onSetThreshold?.(thresholdTarget.id, nextLimit);
    setThresholdTarget(null);
    setThresholdText('');
  };

  return (
    <View style={{ gap: 12 }}>
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 8,
        }}
      >
        <Text
          style={{
            fontFamily: 'PlusJakartaSans_700Bold',
            fontSize: 16,
            color: OWNER_THEME.textBody,
          }}
        >
          Khata & Monthly Invoices
        </Text>

        <TouchableOpacity
          onPress={buildMonthlySalesSummary}
          activeOpacity={0.88}
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            backgroundColor: OWNER_THEME.primary,
            paddingHorizontal: 11,
            paddingVertical: 7,
            borderRadius: 10,
          }}
        >
          <FileText size={13} color="#FFFFFF" />
          <Text
            numberOfLines={1}
            style={{
              fontFamily: 'PlusJakartaSans_700Bold',
              fontSize: 11.5,
              color: '#FFFFFF',
              marginLeft: 5,
            }}
          >
            Monthly Sales Bill
          </Text>
        </TouchableOpacity>
      </View>

      <View
        style={{
          backgroundColor: OWNER_THEME.cardBg,
          borderRadius: 16,
          padding: 12,
          borderWidth: 1,
          borderColor: OWNER_THEME.borderCard,
          flexDirection: 'row',
          justifyContent: 'space-between',
          gap: 10,
        }}
      >
        <View style={{ flex: 1 }}>
          <Text
            style={{
              fontFamily: 'Inter_500Medium',
              fontSize: 11,
              color: OWNER_THEME.textMuted,
            }}
          >
            Total Khata Dues
          </Text>
          <Text
            style={{
              fontFamily: 'PlusJakartaSans_700Bold',
              fontSize: 15,
              color: OWNER_THEME.primaryDark,
              marginTop: 2,
            }}
          >
            Rs. {totalPendingDues.toLocaleString()}
          </Text>
        </View>

        <View style={{ alignItems: 'flex-end' }}>
          <Text
            style={{
              fontFamily: 'Inter_500Medium',
              fontSize: 11,
              color: OWNER_THEME.textMuted,
            }}
          >
            Customer Custody
          </Text>
          <Text
            style={{
              fontFamily: 'PlusJakartaSans_700Bold',
              fontSize: 15,
              color: OWNER_THEME.textBody,
              marginTop: 2,
            }}
          >
            {totalCustodyBottles} Bottles ({visibleAccounts.length})
          </Text>
        </View>
      </View>

      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <View
          style={{
            flex: 1,
            minWidth: 0,
            flexDirection: 'row',
            alignItems: 'center',
            backgroundColor: '#FFFFFF',
            borderRadius: 12,
            paddingHorizontal: 10,
            height: 38,
            borderWidth: 1,
            borderColor: OWNER_THEME.borderInput,
          }}
        >
          <Search size={14} color={OWNER_THEME.textMuted} />
          <TextInput
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholder="Search customer or area..."
            placeholderTextColor="#94A3B8"
            style={{
              flex: 1,
              fontFamily: 'Inter_500Medium',
              fontSize: 12,
              color: OWNER_THEME.textBody,
              marginLeft: 6,
              paddingVertical: 0,
            }}
          />
          {searchQuery.length > 0 ? (
            <TouchableOpacity
              onPress={() => setSearchQuery('')}
              style={{ padding: 4 }}
            >
              <X size={13} color={OWNER_THEME.textMuted} />
            </TouchableOpacity>
          ) : null}
        </View>

        <TouchableOpacity
          onPress={() => setOnlyUnpaid((prev) => !prev)}
          style={{
            paddingHorizontal: 11,
            height: 38,
            borderRadius: 12,
            alignItems: 'center',
            justifyContent: 'center',
            borderWidth: 1,
            borderColor: onlyUnpaid
              ? OWNER_THEME.primary
              : OWNER_THEME.borderInput,
            backgroundColor: onlyUnpaid ? OWNER_THEME.pillBlueBg : '#FFFFFF',
            flexShrink: 0,
          }}
        >
          <Text
            numberOfLines={1}
            style={{
              fontFamily: 'PlusJakartaSans_700Bold',
              fontSize: 11.5,
              color: onlyUnpaid ? OWNER_THEME.primaryDark : OWNER_THEME.textBody,
            }}
          >
            Unpaid Only
          </Text>
        </TouchableOpacity>
      </View>

      {invoiceText ? (
        <View
          style={{
            backgroundColor: OWNER_THEME.cardBg,
            borderRadius: 18,
            padding: 14,
            borderWidth: 1,
            borderColor: OWNER_THEME.borderAccent,
          }}
        >
          <Text
            style={{
              fontFamily: 'PlusJakartaSans_700Bold',
              fontSize: 13,
              color: OWNER_THEME.textHeading,
              marginBottom: 6,
            }}
          >
            Invoice Preview
          </Text>
          <Text
            style={{
              fontFamily: 'Inter_500Medium',
              fontSize: 12,
              color: OWNER_THEME.textBody,
              lineHeight: 18,
            }}
          >
            {invoiceText}
          </Text>
          <View
            style={{
              flexDirection: 'row',
              justifyContent: 'flex-end',
              gap: 8,
              marginTop: 10,
            }}
          >
            <TouchableOpacity
              onPress={() => setInvoiceText(null)}
              style={{
                paddingHorizontal: 11,
                paddingVertical: 6,
                borderRadius: 8,
                borderWidth: 1,
                borderColor: OWNER_THEME.borderInput,
              }}
            >
              <Text
                style={{
                  fontFamily: 'Inter_600SemiBold',
                  fontSize: 11.5,
                  color: OWNER_THEME.textMuted,
                }}
              >
                Close
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={handlePrintShare}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                paddingHorizontal: 12,
                paddingVertical: 6,
                borderRadius: 8,
                backgroundColor: OWNER_THEME.primary,
              }}
            >
              <Printer size={13} color="#FFFFFF" />
              <Text
                style={{
                  fontFamily: 'PlusJakartaSans_700Bold',
                  fontSize: 11.5,
                  color: '#FFFFFF',
                  marginLeft: 5,
                }}
              >
                Print / Share
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      ) : null}

      {filteredAccounts.length === 0 ? (
        <View
          style={{
            backgroundColor: OWNER_THEME.cardBg,
            borderRadius: 18,
            padding: 20,
            borderWidth: 1,
            borderColor: OWNER_THEME.borderCard,
            alignItems: 'center',
          }}
        >
          <Text
            style={{
              fontFamily: 'Inter_500Medium',
              fontSize: 12.5,
              color: OWNER_THEME.textMuted,
            }}
          >
            No active or pending Khata accounts found.
          </Text>
        </View>
      ) : (
        filteredAccounts.map((cust) => {
          const isPending = cust.status === 'pending';
          const thresholdAlert = isNearOrAtThreshold(
            cust.balanceDue,
            cust.creditLimit
          );
          const exceededLimit =
            Boolean(cust.creditLimit && cust.creditLimit > 0) &&
            cust.balanceDue >= (cust.creditLimit as number);

          return (
            <View
              key={cust.id}
              style={{
                backgroundColor: OWNER_THEME.cardBg,
                borderRadius: 20,
                padding: 15,
                borderWidth: 1,
                borderColor: thresholdAlert
                  ? '#FCA5A5'
                  : isPending
                  ? '#FDE68A'
                  : OWNER_THEME.borderCard,
              }}
            >
              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'flex-start',
                  justifyContent: 'space-between',
                  gap: 8,
                }}
              >
                <View style={{ flex: 1, minWidth: 0 }}>
                  <View
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 6,
                      flexWrap: 'wrap',
                    }}
                  >
                    <Text
                      style={{
                        fontFamily: 'PlusJakartaSans_700Bold',
                        fontSize: 15,
                        color: OWNER_THEME.textBody,
                      }}
                    >
                      {cust.name}
                    </Text>
                    <View
                      style={{
                        backgroundColor: isPending ? '#FEF3C7' : '#DCFCE7',
                        paddingHorizontal: 8,
                        paddingVertical: 2,
                        borderRadius: 999,
                      }}
                    >
                      <Text
                        style={{
                          fontFamily: 'PlusJakartaSans_700Bold',
                          fontSize: 10,
                          color: isPending ? '#B45309' : '#15803D',
                        }}
                      >
                        {isPending ? 'PENDING APPROVAL' : 'VERIFIED'}
                      </Text>
                    </View>
                  </View>
                  <Text
                    style={{
                      fontFamily: 'Inter_400Regular',
                      fontSize: 12,
                      color: OWNER_THEME.textMuted,
                      marginTop: 2,
                    }}
                  >
                    {cust.zone} • {cust.monthlyBottles} bottles/mo
                  </Text>
                  <View
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 4,
                      marginTop: 4,
                    }}
                  >
                    <Phone size={12} color={OWNER_THEME.textMuted} />
                    <Text
                      style={{
                        fontFamily: 'Inter_500Medium',
                        fontSize: 11.5,
                        color: OWNER_THEME.textMuted,
                      }}
                    >
                      {cust.phone}
                    </Text>
                  </View>
                </View>

                <View style={{ alignItems: 'flex-end', flexShrink: 0 }}>
                  <Text
                    style={{
                      fontFamily: 'PlusJakartaSans_700Bold',
                      fontSize: 15,
                      color: thresholdAlert
                        ? '#DC2626'
                        : cust.balanceDue > 0
                        ? OWNER_THEME.primaryDark
                        : '#059669',
                    }}
                  >
                    Rs. {cust.balanceDue.toLocaleString()}
                  </Text>
                  <Text
                    style={{
                      fontFamily: 'Inter_500Medium',
                      fontSize: 11,
                      color: OWNER_THEME.textMuted,
                      marginTop: 2,
                    }}
                  >
                    {cust.bottlesAtHome} bottles custody
                  </Text>
                  {cust.creditLimit ? (
                    <Text
                      style={{
                        fontFamily: 'Inter_500Medium',
                        fontSize: 10.5,
                        color: thresholdAlert ? '#DC2626' : OWNER_THEME.textMuted,
                        marginTop: 2,
                      }}
                    >
                      Limit: Rs. {cust.creditLimit.toLocaleString()}
                    </Text>
                  ) : null}
                </View>
              </View>

              {thresholdAlert && cust.creditLimit ? (
                <View
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 6,
                    marginTop: 10,
                    paddingHorizontal: 10,
                    paddingVertical: 8,
                    borderRadius: 10,
                    backgroundColor: '#FEF2F2',
                    borderWidth: 1,
                    borderColor: '#FECACA',
                  }}
                >
                  <AlertTriangle size={14} color="#DC2626" />
                  <Text
                    style={{
                      flex: 1,
                      fontFamily: 'Inter_600SemiBold',
                      fontSize: 11.5,
                      color: '#991B1B',
                    }}
                  >
                    {exceededLimit
                      ? `Khata reached limit (Rs. ${cust.creditLimit.toLocaleString()}). Collect dues or pause credit.`
                      : `Khata is close to limit (Rs. ${cust.creditLimit.toLocaleString()}). Notify customer.`}
                  </Text>
                </View>
              ) : null}

              <View
                style={{
                  flexDirection: 'row',
                  justifyContent: 'flex-end',
                  flexWrap: 'wrap',
                  gap: 8,
                  marginTop: 12,
                  paddingTop: 10,
                  borderTopWidth: 1,
                  borderTopColor: OWNER_THEME.borderCard,
                }}
              >
                {onSetThreshold ? (
                  <TouchableOpacity
                    onPress={() => openThresholdModal(cust)}
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 4,
                      paddingHorizontal: 10,
                      paddingVertical: 7,
                      borderRadius: 9,
                      borderWidth: 1,
                      borderColor: OWNER_THEME.borderInput,
                      backgroundColor: '#FFFFFF',
                    }}
                  >
                    <SlidersHorizontal size={12.5} color={OWNER_THEME.textBody} />
                    <Text
                      style={{
                        fontFamily: 'PlusJakartaSans_700Bold',
                        fontSize: 11.5,
                        color: OWNER_THEME.textBody,
                      }}
                    >
                      Set Limit
                    </Text>
                  </TouchableOpacity>
                ) : null}

                {isPending && onApproveKhata ? (
                  <TouchableOpacity
                    onPress={() => void onApproveKhata(cust.id)}
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 4,
                      paddingHorizontal: 12,
                      paddingVertical: 7,
                      borderRadius: 9,
                      backgroundColor: '#059669',
                    }}
                  >
                    <CheckCircle2 size={13} color="#FFFFFF" />
                    <Text
                      style={{
                        fontFamily: 'PlusJakartaSans_700Bold',
                        fontSize: 11.5,
                        color: '#FFFFFF',
                      }}
                    >
                      Approve Khata
                    </Text>
                  </TouchableOpacity>
                ) : null}

                <TouchableOpacity
                  onPress={() => buildCustomerInvoice(cust)}
                  style={{
                    paddingHorizontal: 11,
                    paddingVertical: 7,
                    borderRadius: 9,
                    borderWidth: 1,
                    borderColor: OWNER_THEME.borderInput,
                    backgroundColor: '#FFFFFF',
                  }}
                >
                  <Text
                    style={{
                      fontFamily: 'PlusJakartaSans_700Bold',
                      fontSize: 11.5,
                      color: OWNER_THEME.primaryDark,
                    }}
                  >
                    Print Invoice
                  </Text>
                </TouchableOpacity>

                {cust.balanceDue > 0 ? (
                  <TouchableOpacity
                    onPress={() => openPaymentModal(cust)}
                    style={{
                      paddingHorizontal: 12,
                      paddingVertical: 7,
                      borderRadius: 9,
                      backgroundColor: OWNER_THEME.primary,
                    }}
                  >
                    <Text
                      style={{
                        fontFamily: 'PlusJakartaSans_700Bold',
                        fontSize: 11.5,
                        color: '#FFFFFF',
                      }}
                    >
                      Receive Payment
                    </Text>
                  </TouchableOpacity>
                ) : null}
              </View>
            </View>
          );
        })
      )}

      <Modal
        visible={Boolean(paymentTarget)}
        transparent
        animationType="fade"
        onRequestClose={() => setPaymentTarget(null)}
      >
        <View
          style={{
            flex: 1,
            backgroundColor: 'rgba(15, 23, 42, 0.52)',
            justifyContent: 'center',
            padding: 20,
          }}
        >
          <View
            style={{
              backgroundColor: '#FFFFFF',
              borderRadius: 20,
              padding: 16,
              borderWidth: 1,
              borderColor: OWNER_THEME.borderCard,
              gap: 12,
            }}
          >
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
              }}
            >
              <View
                style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}
              >
                <Wallet size={16} color={OWNER_THEME.primary} />
                <Text
                  style={{
                    fontFamily: 'PlusJakartaSans_700Bold',
                    fontSize: 15.5,
                    color: OWNER_THEME.textBody,
                  }}
                >
                  Record Khata Payment
                </Text>
              </View>
              <TouchableOpacity onPress={() => setPaymentTarget(null)}>
                <X size={16} color={OWNER_THEME.textBody} />
              </TouchableOpacity>
            </View>

            {paymentTarget ? (
              <Text
                style={{
                  fontFamily: 'Inter_500Medium',
                  fontSize: 12.5,
                  color: OWNER_THEME.textMuted,
                }}
              >
                {paymentTarget.name} • Current Due: Rs.{' '}
                {paymentTarget.balanceDue.toLocaleString()}
              </Text>
            ) : null}

            <TextInput
              value={paymentAmountText}
              onChangeText={setPaymentAmountText}
              keyboardType="numeric"
              placeholder="Enter amount received (Rs.)"
              placeholderTextColor="#94A3B8"
              textAlignVertical="center"
              style={{
                backgroundColor: '#FFFFFF',
                borderWidth: 1,
                borderColor: OWNER_THEME.borderInput,
                borderRadius: 11,
                paddingHorizontal: 12,
                paddingVertical: 9,
                fontFamily: 'PlusJakartaSans_700Bold',
                fontSize: 14,
                lineHeight: 20,
                color: OWNER_THEME.textBody,
              }}
            />

            {paymentTarget ? (
              <View style={{ flexDirection: 'row', gap: 8 }}>
                {[500, 1000].map((preset) => (
                  <TouchableOpacity
                    key={preset}
                    onPress={() => setPaymentAmountText(String(preset))}
                    style={{
                      paddingHorizontal: 10,
                      paddingVertical: 6,
                      borderRadius: 8,
                      backgroundColor: OWNER_THEME.rowBg,
                      borderWidth: 1,
                      borderColor: OWNER_THEME.borderCard,
                    }}
                  >
                    <Text
                      style={{
                        fontFamily: 'Inter_600SemiBold',
                        fontSize: 11.5,
                        color: OWNER_THEME.textBody,
                      }}
                    >
                      Rs. {preset}
                    </Text>
                  </TouchableOpacity>
                ))}
                <TouchableOpacity
                  onPress={() =>
                    setPaymentAmountText(String(paymentTarget.balanceDue))
                  }
                  style={{
                    paddingHorizontal: 10,
                    paddingVertical: 6,
                    borderRadius: 8,
                    backgroundColor: OWNER_THEME.pillBlueBg,
                  }}
                >
                  <Text
                    style={{
                      fontFamily: 'PlusJakartaSans_700Bold',
                      fontSize: 11.5,
                      color: OWNER_THEME.primaryDark,
                    }}
                  >
                    Full Due
                  </Text>
                </TouchableOpacity>
              </View>
            ) : null}

            <TouchableOpacity
              onPress={handleConfirmPayment}
              style={{
                paddingVertical: 11,
                borderRadius: 12,
                alignItems: 'center',
                backgroundColor: OWNER_THEME.primary,
              }}
            >
              <Text
                style={{
                  fontFamily: 'PlusJakartaSans_700Bold',
                  fontSize: 13,
                  color: '#FFFFFF',
                }}
              >
                Confirm Payment
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      <Modal
        visible={Boolean(thresholdTarget)}
        transparent
        animationType="fade"
        onRequestClose={() => setThresholdTarget(null)}
      >
        <View
          style={{
            flex: 1,
            backgroundColor: 'rgba(15, 23, 42, 0.52)',
            justifyContent: 'center',
            padding: 20,
          }}
        >
          <View
            style={{
              backgroundColor: '#FFFFFF',
              borderRadius: 20,
              padding: 16,
              borderWidth: 1,
              borderColor: OWNER_THEME.borderCard,
              gap: 12,
            }}
          >
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
              }}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <SlidersHorizontal size={16} color={OWNER_THEME.primary} />
                <Text
                  style={{
                    fontFamily: 'PlusJakartaSans_700Bold',
                    fontSize: 15.5,
                    color: OWNER_THEME.textBody,
                  }}
                >
                  Khata Credit Threshold
                </Text>
              </View>
              <TouchableOpacity onPress={() => setThresholdTarget(null)}>
                <X size={16} color={OWNER_THEME.textBody} />
              </TouchableOpacity>
            </View>

            {thresholdTarget ? (
              <Text
                style={{
                  fontFamily: 'Inter_500Medium',
                  fontSize: 12.5,
                  color: OWNER_THEME.textMuted,
                }}
              >
                {thresholdTarget.name} • Notify when balance reaches or is close
                to limit (90%+).
              </Text>
            ) : null}

            <TextInput
              value={thresholdText}
              onChangeText={setThresholdText}
              keyboardType="numeric"
              placeholder="e.g. 2000 (leave empty to clear)"
              placeholderTextColor="#94A3B8"
              textAlignVertical="center"
              style={{
                backgroundColor: '#FFFFFF',
                borderWidth: 1,
                borderColor: OWNER_THEME.borderInput,
                borderRadius: 11,
                paddingHorizontal: 12,
                paddingVertical: 9,
                fontFamily: 'PlusJakartaSans_700Bold',
                fontSize: 14,
                lineHeight: 20,
                color: OWNER_THEME.textBody,
              }}
            />

            <View style={{ flexDirection: 'row', gap: 8 }}>
              {[2000, 5000, 10000].map((preset) => (
                <TouchableOpacity
                  key={preset}
                  onPress={() => setThresholdText(String(preset))}
                  style={{
                    paddingHorizontal: 10,
                    paddingVertical: 6,
                    borderRadius: 8,
                    backgroundColor: OWNER_THEME.rowBg,
                    borderWidth: 1,
                    borderColor: OWNER_THEME.borderCard,
                  }}
                >
                  <Text
                    style={{
                      fontFamily: 'Inter_600SemiBold',
                      fontSize: 11.5,
                      color: OWNER_THEME.textBody,
                    }}
                  >
                    Rs. {preset.toLocaleString()}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <TouchableOpacity
              onPress={handleSaveThreshold}
              style={{
                paddingVertical: 11,
                borderRadius: 12,
                alignItems: 'center',
                backgroundColor: OWNER_THEME.primary,
              }}
            >
              <Text
                style={{
                  fontFamily: 'PlusJakartaSans_700Bold',
                  fontSize: 13,
                  color: '#FFFFFF',
                }}
              >
                Save Threshold
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}