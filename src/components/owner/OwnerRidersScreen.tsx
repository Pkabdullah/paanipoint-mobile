import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  Modal,
  ActivityIndicator,
} from 'react-native';
import {
  Plus,
  Phone,
  Bike,
  MapPin,
  Users,
  Trash2,
  Pencil,
  Check,
  X,
} from 'lucide-react-native';
import { OWNER_THEME } from './ownerTheme';

export interface PlantRiderItem {
  id: string;
  name: string;
  phone: string;
  vehicle: string;
  assignedZones: string[];
  active: boolean;
}

export interface EditRiderPayload {
  id: string;
  name: string;
  phone: string;
  vehicle: string;
  assignedZones: string[];
  active: boolean;
}

interface OwnerRidersScreenProps {
  riders: PlantRiderItem[];
  serviceAreas: string[];
  onAddRider: (
    name: string,
    phone: string,
    vehicle: string,
    selectedAreas: string[]
  ) => Promise<boolean | void> | boolean | void;
  onEditRider?: (updated: EditRiderPayload) => Promise<void> | void;
  onRemoveRider?: (id: string) => Promise<void> | void;
  onToggleRiderArea?: (riderId: string, area: string) => Promise<void> | void;
}

const VEHICLE_PRESETS = [
  'Bike + Bottle Rack',
  'Loader Rickshaw',
  'Mini Van',
];

function sanitizePkMobile(raw: string): string {
  return raw.replace(/\D/g, '').slice(0, 11);
}

function formatPkPhoneForInput(raw: string): string {
  const digits = String(raw ?? '').replace(/\D/g, '');
  if (digits.startsWith('92')) {
    return digits.slice(2, 12);
  }
  if (digits.startsWith('0')) {
    return digits.slice(1, 11);
  }
  return digits.slice(0, 10);
}

export function OwnerRidersScreen({
  riders,
  serviceAreas,
  onAddRider,
  onEditRider,
  onRemoveRider,
  onToggleRiderArea,
}: OwnerRidersScreenProps) {
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [vehicle, setVehicle] = useState('Bike + Bottle Rack');
  const [selectedAreas, setSelectedAreas] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');
  const [formSuccess, setFormSuccess] = useState('');

  const [editingRider, setEditingRider] = useState<EditRiderPayload | null>(
    null
  );
  const [pendingDeleteRider, setPendingDeleteRider] =
    useState<PlantRiderItem | null>(null);

  const activeCount = riders.filter((r) => r.active).length;

  const toggleNewRiderArea = (area: string) => {
    setSelectedAreas((prev) =>
      prev.includes(area) ? prev.filter((a) => a !== area) : [...prev, area]
    );
  };

  const submit = async () => {
    if (submitting) return;
    setFormError('');
    setFormSuccess('');

    const cleanName = name.trim();
    const tenDigits = formatPkPhoneForInput(phone);

    if (!cleanName) {
      setFormError('Please enter the rider name.');
      return;
    }
    if (!/^3\d{9}$/.test(tenDigits)) {
      setFormError('Enter a valid 10-digit mobile number after +92 (3XXXXXXXXX).');
      return;
    }

    const fullPhone = `+92${tenDigits}`;

    try {
      setSubmitting(true);
      const result = await onAddRider(
        cleanName,
        fullPhone,
        vehicle.trim() || 'Bike + Bottle Rack',
        selectedAreas
      );
      if (result === false) {
        setFormError('Rider could not be saved. Check details or plant setup.');
        return;
      }
      setName('');
      setPhone('');
      setSelectedAreas([]);
      setFormSuccess('Rider added.');
    } catch (err: any) {
      setFormError(err?.message || 'Could not add rider. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const openEditModal = (rider: PlantRiderItem) => {
    setEditingRider({
      id: rider.id,
      name: rider.name,
      phone: sanitizePkMobile(rider.phone),
      vehicle: rider.vehicle,
      assignedZones: [...rider.assignedZones],
      active: rider.active,
    });
  };

  const toggleEditZone = (area: string) => {
    setEditingRider((prev) => {
      if (!prev) return null;
      const exists = prev.assignedZones.includes(area);
      return {
        ...prev,
        assignedZones: exists
          ? prev.assignedZones.filter((z) => z !== area)
          : [...prev.assignedZones, area],
      };
    });
  };

  const saveEdit = async () => {
    if (!editingRider) return;
    const cleanPhone = sanitizePkMobile(editingRider.phone);
    if (!editingRider.name.trim() || !/^03\d{9}$/.test(cleanPhone)) return;
    await onEditRider?.({
      ...editingRider,
      name: editingRider.name.trim(),
      phone: cleanPhone,
      vehicle: editingRider.vehicle.trim() || 'Bike + Bottle Rack',
    });
    setEditingRider(null);
  };

  const confirmDelete = async () => {
    if (!pendingDeleteRider) return;
    await onRemoveRider?.(pendingDeleteRider.id);
    setPendingDeleteRider(null);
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
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: 6,
            marginBottom: 10,
          }}
        >
          <Users size={16} color={OWNER_THEME.primary} />
          <Text
            style={{
              fontFamily: 'PlusJakartaSans_700Bold',
              fontSize: 15.5,
              color: OWNER_THEME.textHeading,
            }}
          >
            Add Rider to RO Plant
          </Text>
        </View>

        <View style={{ gap: 10 }}>
          <TextInput
            value={name}
            onChangeText={(val) => {
              setName(val);
              if (formError) setFormError('');
              if (formSuccess) setFormSuccess('');
            }}
            placeholder="Rider Name (e.g. Bilal Hussain)"
            placeholderTextColor="#94A3B8"
            textAlignVertical="center"
            style={{
              height: 42,
              paddingHorizontal: 12,
              borderRadius: 12,
              backgroundColor: OWNER_THEME.inputBg,
              borderWidth: 1,
              borderColor: OWNER_THEME.borderInput,
              fontFamily: 'Inter_500Medium',
              fontSize: 13.5,
              lineHeight: 18,
              color: OWNER_THEME.textBody,
            }}
          />

          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              height: 42,
              borderRadius: 12,
              backgroundColor: OWNER_THEME.inputBg,
              borderWidth: 1,
              borderColor: OWNER_THEME.borderInput,
              overflow: 'hidden',
            }}
          >
            <View
              style={{
                height: '100%',
                paddingHorizontal: 12,
                justifyContent: 'center',
                backgroundColor: OWNER_THEME.rowBg,
                borderRightWidth: 1,
                borderRightColor: OWNER_THEME.borderInput,
              }}
            >
              <Text
                style={{
                  fontFamily: 'PlusJakartaSans_700Bold',
                  fontSize: 13.5,
                  color: OWNER_THEME.textBody,
                }}
              >
                +92
              </Text>
            </View>
            <TextInput
              value={phone}
              onChangeText={(val) => {
                setPhone(formatPkPhoneForInput(val));
                if (formError) setFormError('');
                if (formSuccess) setFormSuccess('');
              }}
              placeholder="3001234567"
              placeholderTextColor="#94A3B8"
              keyboardType="phone-pad"
              maxLength={10}
              textAlignVertical="center"
              style={{
                flex: 1,
                height: '100%',
                paddingHorizontal: 12,
                fontFamily: 'Inter_500Medium',
                fontSize: 13.5,
                lineHeight: 18,
                color: OWNER_THEME.textBody,
              }}
            />
          </View>

          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
            {VEHICLE_PRESETS.map((preset) => {
              const selected = vehicle === preset;
              return (
                <TouchableOpacity
                  key={preset}
                  onPress={() => setVehicle(preset)}
                  style={{
                    paddingHorizontal: 10,
                    paddingVertical: 6,
                    borderRadius: 9,
                    backgroundColor: selected
                      ? OWNER_THEME.pillBlueBg
                      : OWNER_THEME.rowBg,
                    borderWidth: 1,
                    borderColor: selected
                      ? OWNER_THEME.primary
                      : OWNER_THEME.borderCard,
                  }}
                >
                  <Text
                    style={{
                      fontFamily: 'Inter_600SemiBold',
                      fontSize: 11.5,
                      color: selected
                        ? OWNER_THEME.primaryDark
                        : OWNER_THEME.textBody,
                    }}
                  >
                    {preset}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <TextInput
            value={vehicle}
            onChangeText={setVehicle}
            placeholder="Vehicle / Bottle Rack"
            placeholderTextColor="#94A3B8"
            textAlignVertical="center"
            style={{
              height: 42,
              paddingHorizontal: 12,
              borderRadius: 12,
              backgroundColor: OWNER_THEME.inputBg,
              borderWidth: 1,
              borderColor: OWNER_THEME.borderInput,
              fontFamily: 'Inter_500Medium',
              fontSize: 13.5,
              lineHeight: 18,
              color: OWNER_THEME.textBody,
            }}
          />

          {serviceAreas.length > 0 ? (
            <View style={{ gap: 6 }}>
              <Text
                style={{
                  fontFamily: 'Inter_600SemiBold',
                  fontSize: 12,
                  color: OWNER_THEME.textMuted,
                }}
              >
                Assigned Delivery Areas (Select manually)
              </Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                {serviceAreas.map((area) => {
                  const isPicked = selectedAreas.includes(area);
                  return (
                    <TouchableOpacity
                      key={area}
                      onPress={() => toggleNewRiderArea(area)}
                      style={{
                        paddingHorizontal: 10,
                        paddingVertical: 5,
                        borderRadius: 9,
                        backgroundColor: isPicked
                          ? OWNER_THEME.primary
                          : OWNER_THEME.rowBg,
                        borderWidth: 1,
                        borderColor: isPicked
                          ? OWNER_THEME.primary
                          : OWNER_THEME.borderCard,
                      }}
                    >
                      <Text
                        style={{
                          fontFamily: 'Inter_600SemiBold',
                          fontSize: 11.5,
                          color: isPicked ? '#FFFFFF' : OWNER_THEME.textBody,
                        }}
                      >
                        {area}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>
          ) : null}

          {formError ? (
            <Text
              style={{
                fontFamily: 'Inter_500Medium',
                fontSize: 12,
                color: '#DC2626',
              }}
            >
              {formError}
            </Text>
          ) : null}

          {formSuccess ? (
            <Text
              style={{
                fontFamily: 'Inter_500Medium',
                fontSize: 12,
                color: '#047857',
              }}
            >
              {formSuccess}
            </Text>
          ) : null}

          <TouchableOpacity
            onPress={submit}
            disabled={submitting}
            activeOpacity={0.88}
            style={{
              height: 44,
              borderRadius: 12,
              backgroundColor: OWNER_THEME.primary,
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'center',
              opacity: submitting ? 0.75 : 1,
            }}
          >
            {submitting ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <>
                <Plus size={16} color="#FFFFFF" />
                <Text
                  style={{
                    fontFamily: 'PlusJakartaSans_700Bold',
                    fontSize: 13.5,
                    color: '#FFFFFF',
                    marginLeft: 6,
                  }}
                >
                  Add Rider
                </Text>
              </>
            )}
          </TouchableOpacity>
        </View>
      </View>

      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <Text
          style={{
            fontFamily: 'PlusJakartaSans_700Bold',
            fontSize: 15,
            color: OWNER_THEME.textBody,
          }}
        >
          Delivery Fleet ({riders.length})
        </Text>
        <View
          style={{
            paddingHorizontal: 10,
            paddingVertical: 4,
            borderRadius: 999,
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
            {activeCount} On Duty
          </Text>
        </View>
      </View>

      {riders.length === 0 ? (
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
            No riders added yet. Add a delivery rider above.
          </Text>
        </View>
      ) : (
        riders.map((r) => {
          const areas = r.assignedZones;
          return (
            <View
              key={r.id}
              style={{
                backgroundColor: OWNER_THEME.cardBg,
                borderRadius: 18,
                padding: 15,
                borderWidth: 1,
                borderColor: r.active
                  ? OWNER_THEME.borderAccent
                  : OWNER_THEME.borderCard,
                gap: 10,
              }}
            >
              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'flex-start',
                  justifyContent: 'space-between',
                  gap: 10,
                }}
              >
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text
                    style={{
                      fontFamily: 'PlusJakartaSans_700Bold',
                      fontSize: 15,
                      color: OWNER_THEME.textBody,
                    }}
                  >
                    {r.name}
                  </Text>

                  <View
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 5,
                      marginTop: 5,
                    }}
                  >
                    <Phone size={12} color={OWNER_THEME.textMuted} />
                    <Text
                      style={{
                        fontFamily: 'Inter_500Medium',
                        fontSize: 12,
                        color: OWNER_THEME.textMuted,
                      }}
                    >
                      {r.phone}
                    </Text>
                  </View>

                  <View
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 5,
                      marginTop: 3,
                    }}
                  >
                    <Bike size={12} color={OWNER_THEME.primary} />
                    <Text
                      style={{
                        fontFamily: 'Inter_500Medium',
                        fontSize: 12,
                        color: OWNER_THEME.textBody,
                      }}
                    >
                      {r.vehicle}
                    </Text>
                  </View>
                </View>

                <View
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 5,
                    paddingHorizontal: 9,
                    paddingVertical: 4,
                    borderRadius: 999,
                    backgroundColor: r.active ? '#ECFDF5' : '#F1F5F9',
                    flexShrink: 0,
                  }}
                >
                  <View
                    style={{
                      width: 6,
                      height: 6,
                      borderRadius: 3,
                      backgroundColor: r.active ? '#059669' : '#94A3B8',
                    }}
                  />
                  <Text
                    style={{
                      fontFamily: 'PlusJakartaSans_700Bold',
                      fontSize: 11,
                      color: r.active ? '#047857' : '#64748B',
                    }}
                  >
                    {r.active ? 'On Duty' : 'Off Duty'}
                  </Text>
                </View>
              </View>

              {serviceAreas.length > 0 ? (
                <View
                  style={{
                    gap: 6,
                    paddingTop: 8,
                    borderTopWidth: 1,
                    borderTopColor: OWNER_THEME.borderCard,
                  }}
                >
                  <View
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 5,
                    }}
                  >
                    <MapPin size={12} color={OWNER_THEME.primary} />
                    <Text
                      style={{
                        fontFamily: 'Inter_600SemiBold',
                        fontSize: 11.5,
                        color: OWNER_THEME.primaryDark,
                      }}
                    >
                      Delivery Areas:{' '}
                      {onToggleRiderArea
                        ? '(Tap to toggle)'
                        : areas.length > 0
                        ? areas.join(', ')
                        : 'None assigned'}
                    </Text>
                  </View>

                  {onToggleRiderArea ? (
                    <View
                      style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}
                    >
                      {serviceAreas.map((area) => {
                        const assigned = r.assignedZones.includes(area);
                        return (
                          <TouchableOpacity
                            key={area}
                            onPress={() => onToggleRiderArea(r.id, area)}
                            style={{
                              paddingHorizontal: 9,
                              paddingVertical: 4,
                              borderRadius: 8,
                              backgroundColor: assigned
                                ? OWNER_THEME.pillBlueBg
                                : OWNER_THEME.rowBg,
                              borderWidth: 1,
                              borderColor: assigned
                                ? OWNER_THEME.primary
                                : OWNER_THEME.borderCard,
                            }}
                          >
                            <Text
                              style={{
                                fontFamily: 'Inter_600SemiBold',
                                fontSize: 11,
                                color: assigned
                                  ? OWNER_THEME.primaryDark
                                  : OWNER_THEME.textMuted,
                              }}
                            >
                              {area}
                            </Text>
                          </TouchableOpacity>
                        );
                      })}
                    </View>
                  ) : null}
                </View>
              ) : null}

              {(onEditRider || onRemoveRider) ? (
                <View
                  style={{
                    flexDirection: 'row',
                    justifyContent: 'flex-end',
                    gap: 8,
                    paddingTop: 8,
                    borderTopWidth: 1,
                    borderTopColor: OWNER_THEME.borderCard,
                  }}
                >
                  {onEditRider ? (
                    <TouchableOpacity
                      onPress={() => openEditModal(r)}
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 5,
                        paddingHorizontal: 11,
                        paddingVertical: 6,
                        borderRadius: 9,
                        backgroundColor: OWNER_THEME.pillBlueBg,
                        borderWidth: 1,
                        borderColor: OWNER_THEME.borderAccent,
                      }}
                    >
                      <Pencil size={13} color={OWNER_THEME.primaryDark} />
                      <Text
                        style={{
                          fontFamily: 'PlusJakartaSans_700Bold',
                          fontSize: 11.5,
                          color: OWNER_THEME.primaryDark,
                        }}
                      >
                        Edit Rider
                      </Text>
                    </TouchableOpacity>
                  ) : null}

                  {onRemoveRider ? (
                    <TouchableOpacity
                      onPress={() => setPendingDeleteRider(r)}
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 5,
                        paddingHorizontal: 11,
                        paddingVertical: 6,
                        borderRadius: 9,
                        backgroundColor: '#FEF2F2',
                        borderWidth: 1,
                        borderColor: '#FECACA',
                      }}
                    >
                      <Trash2 size={13} color="#DC2626" />
                      <Text
                        style={{
                          fontFamily: 'PlusJakartaSans_700Bold',
                          fontSize: 11.5,
                          color: '#DC2626',
                        }}
                      >
                        Delete Rider
                      </Text>
                    </TouchableOpacity>
                  ) : null}
                </View>
              ) : null}
            </View>
          );
        })
      )}

      <Modal
        visible={Boolean(editingRider)}
        transparent
        animationType="fade"
        onRequestClose={() => setEditingRider(null)}
      >
        <View
          style={{
            flex: 1,
            backgroundColor: 'rgba(15, 23, 42, 0.45)',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 20,
          }}
        >
          {editingRider ? (
            <View
              style={{
                width: '100%',
                maxWidth: 380,
                backgroundColor: OWNER_THEME.cardBg,
                borderRadius: 20,
                padding: 18,
                borderWidth: 1,
                borderColor: OWNER_THEME.borderCard,
                gap: 10,
              }}
            >
              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                }}
              >
                <Text
                  style={{
                    fontFamily: 'PlusJakartaSans_700Bold',
                    fontSize: 16,
                    color: OWNER_THEME.textHeading,
                  }}
                >
                  Edit Rider
                </Text>
                <TouchableOpacity onPress={() => setEditingRider(null)}>
                  <X size={18} color={OWNER_THEME.textMuted} />
                </TouchableOpacity>
              </View>

              <TextInput
                value={editingRider.name}
                onChangeText={(val) =>
                  setEditingRider((prev) => (prev ? { ...prev, name: val } : null))
                }
                placeholder="Rider Name"
                placeholderTextColor="#94A3B8"
                style={{
                  height: 42,
                  paddingHorizontal: 12,
                  borderRadius: 12,
                  backgroundColor: OWNER_THEME.inputBg,
                  borderWidth: 1,
                  borderColor: OWNER_THEME.borderInput,
                  fontFamily: 'Inter_500Medium',
                  fontSize: 13.5,
                  color: OWNER_THEME.textBody,
                }}
              />

              <TextInput
                value={editingRider.phone}
                onChangeText={(val) =>
                  setEditingRider((prev) =>
                    prev ? { ...prev, phone: sanitizePkMobile(val) } : null
                  )
                }
                placeholder="Rider Mobile (03XXXXXXXXX)"
                placeholderTextColor="#94A3B8"
                keyboardType="number-pad"
                maxLength={11}
                style={{
                  height: 42,
                  paddingHorizontal: 12,
                  borderRadius: 12,
                  backgroundColor: OWNER_THEME.inputBg,
                  borderWidth: 1,
                  borderColor: OWNER_THEME.borderInput,
                  fontFamily: 'Inter_500Medium',
                  fontSize: 13.5,
                  color: OWNER_THEME.textBody,
                }}
              />

              <TextInput
                value={editingRider.vehicle}
                onChangeText={(val) =>
                  setEditingRider((prev) =>
                    prev ? { ...prev, vehicle: val } : null
                  )
                }
                placeholder="Vehicle / Bottle Rack"
                placeholderTextColor="#94A3B8"
                style={{
                  height: 42,
                  paddingHorizontal: 12,
                  borderRadius: 12,
                  backgroundColor: OWNER_THEME.inputBg,
                  borderWidth: 1,
                  borderColor: OWNER_THEME.borderInput,
                  fontFamily: 'Inter_500Medium',
                  fontSize: 13.5,
                  color: OWNER_THEME.textBody,
                }}
              />

              <TouchableOpacity
                onPress={() =>
                  setEditingRider((prev) =>
                    prev ? { ...prev, active: !prev.active } : null
                  )
                }
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  paddingHorizontal: 12,
                  paddingVertical: 10,
                  borderRadius: 12,
                  backgroundColor: OWNER_THEME.rowBg,
                  borderWidth: 1,
                  borderColor: OWNER_THEME.borderCard,
                }}
              >
                <Text
                  style={{
                    fontFamily: 'Inter_600SemiBold',
                    fontSize: 13,
                    color: OWNER_THEME.textBody,
                  }}
                >
                  Duty Status
                </Text>
                <Text
                  style={{
                    fontFamily: 'PlusJakartaSans_700Bold',
                    fontSize: 12,
                    color: editingRider.active ? '#047857' : '#64748B',
                  }}
                >
                  {editingRider.active ? 'On Duty' : 'Off Duty'}
                </Text>
              </TouchableOpacity>

              {serviceAreas.length > 0 ? (
                <View style={{ gap: 6 }}>
                  <Text
                    style={{
                      fontFamily: 'Inter_600SemiBold',
                      fontSize: 12,
                      color: OWNER_THEME.textMuted,
                    }}
                  >
                    Assigned Delivery Areas
                  </Text>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                    {serviceAreas.map((area) => {
                      const picked = editingRider.assignedZones.includes(area);
                      return (
                        <TouchableOpacity
                          key={area}
                          onPress={() => toggleEditZone(area)}
                          style={{
                            paddingHorizontal: 10,
                            paddingVertical: 5,
                            borderRadius: 9,
                            backgroundColor: picked
                              ? OWNER_THEME.primary
                              : OWNER_THEME.rowBg,
                            borderWidth: 1,
                            borderColor: picked
                              ? OWNER_THEME.primary
                              : OWNER_THEME.borderCard,
                          }}
                        >
                          <Text
                            style={{
                              fontFamily: 'Inter_600SemiBold',
                              fontSize: 11.5,
                              color: picked ? '#FFFFFF' : OWNER_THEME.textBody,
                            }}
                          >
                            {area}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </View>
              ) : null}

              <View style={{ flexDirection: 'row', gap: 10, marginTop: 6 }}>
                <TouchableOpacity
                  onPress={() => setEditingRider(null)}
                  style={{
                    flex: 1,
                    height: 42,
                    borderRadius: 12,
                    backgroundColor: '#F1F5F9',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Text
                    style={{
                      fontFamily: 'PlusJakartaSans_700Bold',
                      fontSize: 13,
                      color: '#475569',
                    }}
                  >
                    Cancel
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  onPress={saveEdit}
                  style={{
                    flex: 1,
                    height: 42,
                    borderRadius: 12,
                    backgroundColor: OWNER_THEME.primary,
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 5,
                  }}
                >
                  <Check size={15} color="#FFFFFF" />
                  <Text
                    style={{
                      fontFamily: 'PlusJakartaSans_700Bold',
                      fontSize: 13,
                      color: '#FFFFFF',
                    }}
                  >
                    Save Changes
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          ) : null}
        </View>
      </Modal>

      <Modal
        visible={Boolean(pendingDeleteRider)}
        transparent
        animationType="fade"
        onRequestClose={() => setPendingDeleteRider(null)}
      >
        <View
          style={{
            flex: 1,
            backgroundColor: 'rgba(15, 23, 42, 0.45)',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 20,
          }}
        >
          {pendingDeleteRider ? (
            <View
              style={{
                width: '100%',
                maxWidth: 340,
                backgroundColor: OWNER_THEME.cardBg,
                borderRadius: 20,
                padding: 18,
                borderWidth: 1,
                borderColor: OWNER_THEME.borderCard,
                gap: 12,
              }}
            >
              <Text
                style={{
                  fontFamily: 'PlusJakartaSans_700Bold',
                  fontSize: 16,
                  color: OWNER_THEME.textBody,
                }}
              >
                Delete Rider?
              </Text>
              <Text
                style={{
                  fontFamily: 'Inter_400Regular',
                  fontSize: 13,
                  color: OWNER_THEME.textMuted,
                  lineHeight: 19,
                }}
              >
                Remove {pendingDeleteRider.name} ({pendingDeleteRider.phone}) from
                your plant fleet?
              </Text>

              <View style={{ flexDirection: 'row', gap: 10, marginTop: 4 }}>
                <TouchableOpacity
                  onPress={() => setPendingDeleteRider(null)}
                  style={{
                    flex: 1,
                    height: 42,
                    borderRadius: 12,
                    backgroundColor: '#F1F5F9',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Text
                    style={{
                      fontFamily: 'PlusJakartaSans_700Bold',
                      fontSize: 13,
                      color: '#475569',
                    }}
                  >
                    Cancel
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  onPress={confirmDelete}
                  style={{
                    flex: 1,
                    height: 42,
                    borderRadius: 12,
                    backgroundColor: '#DC2626',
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
                    Delete
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          ) : null}
        </View>
      </Modal>
    </View>
  );
}