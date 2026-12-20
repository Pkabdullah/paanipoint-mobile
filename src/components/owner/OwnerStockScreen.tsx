import React from 'react';
import { View, Text, TextInput, TouchableOpacity } from 'react-native';
import { OWNER_THEME } from './ownerTheme';

export interface PlantStockState {
  filled19L: number;
  empty19L: number;
  customerCustody19L: number;
  lowStockAlertAt: number;
  sealsAndCaps: number;
}

interface OwnerStockScreenProps {
  stock: PlantStockState;
  onChangeStock: (next: PlantStockState) => void;
  onPersistStock?: (next: PlantStockState) => void | Promise<void>;
  onFillBatch: (bottles: number) => void;
}

const STOCK_ROWS: { key: keyof PlantStockState; label: string; step: number }[] = [
  { key: 'filled19L', label: 'Filled 19L Bottles', step: 5 },
  { key: 'empty19L', label: 'Empty Bottles at Plant', step: 5 },
  { key: 'customerCustody19L', label: 'Bottles in Custody', step: 1 },
  { key: 'lowStockAlertAt', label: 'Low Stock Alert At', step: 5 },
  { key: 'sealsAndCaps', label: 'Seals & Caps', step: 25 },
];

export function OwnerStockScreen({
  stock,
  onChangeStock,
  onPersistStock,
  onFillBatch,
}: OwnerStockScreenProps) {
  const commitStock = (next: PlantStockState) => {
    onChangeStock(next);
    void onPersistStock?.(next);
  };

  const adjustField = (key: keyof PlantStockState, delta: number) => {
    const nextVal = Math.max(0, (stock[key] || 0) + delta);
    commitStock({ ...stock, [key]: nextVal });
  };

  return (
    <View style={{ gap: 14 }}>
      <View
        style={{
          backgroundColor: OWNER_THEME.cardBg,
          borderRadius: 20,
          padding: 16,
          borderWidth: 1,
          borderColor: OWNER_THEME.borderCard,
        }}
      >
        <Text
          style={{
            fontFamily: 'PlusJakartaSans_700Bold',
            fontSize: 15,
            color: OWNER_THEME.textHeading,
            marginBottom: 12,
          }}
        >
          Inventory & Stock Setup
        </Text>

        <View style={{ gap: 10 }}>
          {STOCK_ROWS.map((row) => (
            <View
              key={row.key}
              style={{
                backgroundColor: OWNER_THEME.rowBg,
                padding: 11,
                borderRadius: 13,
                borderWidth: 1,
                borderColor: OWNER_THEME.borderCard,
              }}
            >
              <Text
                style={{
                  fontFamily: 'Inter_600SemiBold',
                  fontSize: 12.5,
                  color: OWNER_THEME.textBody,
                  marginBottom: 8,
                }}
              >
                {row.label}
              </Text>

              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 8,
                }}
              >
                <TouchableOpacity
                  onPress={() => adjustField(row.key, -row.step)}
                  style={{
                    width: 40,
                    height: 38,
                    borderRadius: 10,
                    backgroundColor: '#FFFFFF',
                    borderWidth: 1,
                    borderColor: OWNER_THEME.borderInput,
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Text
                    style={{
                      fontFamily: 'PlusJakartaSans_700Bold',
                      fontSize: 16,
                      color: OWNER_THEME.primary,
                    }}
                  >
                    −
                  </Text>
                </TouchableOpacity>

                <TextInput
                  value={String(stock[row.key])}
                  onChangeText={(txt) => {
                    const digitsOnly = txt.replace(/[^0-9]/g, '');
                    const parsed = digitsOnly ? parseInt(digitsOnly, 10) : 0;
                    commitStock({ ...stock, [row.key]: parsed });
                  }}
                  keyboardType="number-pad"
                  maxLength={5}
                  style={{
                    flex: 1,
                    height: 38,
                    paddingHorizontal: 10,
                    borderRadius: 10,
                    backgroundColor: OWNER_THEME.inputBg,
                    borderWidth: 1,
                    borderColor: OWNER_THEME.borderInput,
                    textAlign: 'center',
                    fontFamily: 'Inter_600SemiBold',
                    fontSize: 14,
                    color: OWNER_THEME.textBody,
                    fontVariant: ['tabular-nums'],
                  }}
                />

                <TouchableOpacity
                  onPress={() => adjustField(row.key, row.step)}
                  style={{
                    width: 40,
                    height: 38,
                    borderRadius: 10,
                    backgroundColor: '#FFFFFF',
                    borderWidth: 1,
                    borderColor: OWNER_THEME.borderInput,
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Text
                    style={{
                      fontFamily: 'PlusJakartaSans_700Bold',
                      fontSize: 16,
                      color: OWNER_THEME.primary,
                    }}
                  >
                    +
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          ))}
        </View>

        <TouchableOpacity
          onPress={() => onFillBatch(25)}
          style={{
            marginTop: 14,
            height: 44,
            borderRadius: 12,
            backgroundColor: OWNER_THEME.primary,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Text
            style={{
              fontFamily: 'PlusJakartaSans_700Bold',
              fontSize: 13,
              color: '#FFFFFF',
            }}
          >
            + Fill 25 Empty Bottles from RO
          </Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}