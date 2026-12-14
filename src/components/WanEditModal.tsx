import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ApiError } from '../api/client';
import {
  CPE_EDIT_ENUM_LABELS,
  CPE_EDIT_LABELS,
  WAN_EDIT_GROUPS,
  setCPEConfig,
  type CpeEditField,
  type CpeEditTarget,
} from '../api/cpes';
import { colors } from '../theme';
import { Icon } from './Icon';

type Values = Record<string, string | number | boolean | null | undefined>;

export function WanEditModal({
  visible,
  title,
  serverId,
  deviceId,
  target,
  edit,
  onClose,
  onSaved,
}: {
  visible: boolean;
  title: string;
  serverId: string;
  deviceId: string;
  target: string;
  edit?: CpeEditTarget | null;
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  const insets = useSafeAreaInsets();
  const fields = useMemo(() => edit?.fields || [], [edit]);
  const [values, setValues] = useState<Values>({});
  const [initial, setInitial] = useState<Values>({});
  const [showPw, setShowPw] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [enumPicker, setEnumPicker] = useState<CpeEditField | null>(null);

  useEffect(() => {
    if (!visible) {
      return;
    }
    const next: Values = {};
    const base: Values = {};
    for (const field of fields) {
      const value =
        field.type === 'password'
          ? ''
          : field.type === 'int' && field.value != null && field.value !== ''
            ? Number(field.value)
            : field.value;
      next[field.key] = value as Values[string];
      base[field.key] = value as Values[string];
    }
    setValues(next);
    setInitial(base);
    setShowPw(false);
    setSaving(false);
    setError('');
    setEnumPicker(null);
  }, [visible, target, fields]);

  const groups = useMemo(() => {
    const used = new Set<string>();
    const built = WAN_EDIT_GROUPS.map(group => {
      const groupFields = group.keys
        .map(key => fields.find(field => field.key === key))
        .filter((field): field is CpeEditField => !!field);
      groupFields.forEach(field => used.add(field.key));
      return { title: group.title, fields: groupFields };
    }).filter(group => group.fields.length > 0);
    const other = fields.filter(field => !used.has(field.key));
    if (other.length) {
      built.push({ title: 'Other', fields: other });
    }
    return built;
  }, [fields]);

  function patch(key: string, value: Values[string]) {
    setValues(current => ({ ...current, [key]: value }));
  }

  function dependsOff(key: string) {
    if (key === 'wan.vlan_id') {
      return values['wan.vlan_enable'] === false;
    }
    return false;
  }

  function save() {
    const changed: Record<string, string | number | boolean> = {};
    for (const field of fields) {
      if (!field.writable) {
        continue;
      }
      const value = values[field.key];
      if (field.type === 'password') {
        if (value) {
          changed[field.key] = String(value);
        }
        continue;
      }
      if (value !== initial[field.key]) {
        if (
          value !== '' ||
          (initial[field.key] !== null && initial[field.key] !== undefined)
        ) {
          changed[field.key] = value as string | number | boolean;
        }
      }
    }

    if (!Object.keys(changed).length) {
      setError('Nothing changed.');
      return;
    }

    Alert.alert(
      'Apply settings',
      'Send these changes to the router now?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Apply',
          onPress: async () => {
            setSaving(true);
            setError('');
            try {
              const message = await setCPEConfig({
                serverId,
                deviceId,
                section: 'wan',
                target,
                values: changed,
              });
              onSaved(message);
              onClose();
            } catch (err) {
              setError(
                err instanceof ApiError
                  ? err.message
                  : err instanceof Error
                    ? err.message
                    : 'Not applied',
              );
            } finally {
              setSaving(false);
            }
          },
        },
      ],
    );
  }

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent
      onRequestClose={onClose}>
      <View style={styles.root}>
        <Pressable style={styles.backdrop} onPress={onClose} />
        <View
          style={[
            styles.sheet,
            { paddingBottom: Math.max(16, insets.bottom + 12) },
          ]}>
          <View style={styles.head}>
            <Text style={styles.title} numberOfLines={2}>
              {title}
            </Text>
            <Pressable onPress={onClose} hitSlop={10} disabled={saving}>
              <Icon name="close" size={22} color={colors.muted} />
            </Pressable>
          </View>

          {saving ? (
            <ActivityIndicator
              color={colors.primary}
              style={styles.progress}
            />
          ) : null}

          <ScrollView
            style={styles.scroll}
            contentContainerStyle={styles.content}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}>
            {groups.map(group => (
              <View key={group.title} style={styles.fieldset}>
                <Text style={styles.legend}>{group.title}</Text>
                {group.fields.map(field => {
                  const disabled =
                    !field.writable || saving || dependsOff(field.key);
                  const label = CPE_EDIT_LABELS[field.key] || field.key;
                  return (
                    <View
                      key={field.key}
                      style={[styles.row, !field.writable && styles.rowRo]}>
                      <Text style={styles.label}>{label}</Text>
                      <View style={styles.control}>
                        {field.type === 'bool' ? (
                          <Switch
                            value={!!values[field.key]}
                            onValueChange={value => patch(field.key, value)}
                            disabled={disabled}
                            trackColor={{
                              false: colors.line,
                              true: colors.primarySoft,
                            }}
                            thumbColor={
                              values[field.key] ? colors.primary : '#f4f3f4'
                            }
                          />
                        ) : field.type === 'enum' ? (
                          <Pressable
                            disabled={disabled}
                            onPress={() => setEnumPicker(field)}
                            style={[
                              styles.select,
                              disabled && styles.controlDisabled,
                            ]}>
                            <Text style={styles.selectText} numberOfLines={1}>
                              {CPE_EDIT_ENUM_LABELS[
                                String(values[field.key] ?? '')
                              ] ||
                                String(values[field.key] ?? '—')}
                            </Text>
                            <Icon
                              name="chevron"
                              size={18}
                              color={colors.muted}
                            />
                          </Pressable>
                        ) : field.type === 'password' ? (
                          <View
                            style={[
                              styles.passwordWrap,
                              disabled && styles.controlDisabled,
                            ]}>
                            <TextInput
                              value={String(values[field.key] ?? '')}
                              onChangeText={text => patch(field.key, text)}
                              placeholder="Leave blank to keep"
                              placeholderTextColor={colors.muted}
                              secureTextEntry={!showPw}
                              editable={!disabled}
                              autoCapitalize="none"
                              autoCorrect={false}
                              style={styles.input}
                            />
                            <Pressable
                              onPress={() => setShowPw(value => !value)}
                              hitSlop={8}
                              disabled={disabled}>
                              <Icon
                                name={showPw ? 'eyeOff' : 'eye'}
                                size={18}
                                color={colors.muted}
                              />
                            </Pressable>
                          </View>
                        ) : (
                          <TextInput
                            value={
                              values[field.key] == null
                                ? ''
                                : String(values[field.key])
                            }
                            onChangeText={text =>
                              patch(
                                field.key,
                                field.type === 'int'
                                  ? text === ''
                                    ? ''
                                    : Number(text)
                                  : text,
                              )
                            }
                            editable={!disabled}
                            keyboardType={
                              field.type === 'int' ? 'number-pad' : 'default'
                            }
                            autoCapitalize="none"
                            autoCorrect={false}
                            style={[
                              styles.inputBox,
                              disabled && styles.controlDisabled,
                            ]}
                          />
                        )}
                        {!field.writable ? (
                          <Text style={styles.readOnly}>
                            read-only on this router
                          </Text>
                        ) : null}
                      </View>
                    </View>
                  );
                })}
              </View>
            ))}

            <Text style={styles.note}>
              Only settings this router has are listed. Changes go to the router
              at once; if it does not answer, they apply on its next inform.
            </Text>
            {error ? <Text style={styles.error}>{error}</Text> : null}
          </ScrollView>

          <View style={styles.actions}>
            <Pressable onPress={onClose} disabled={saving} style={styles.cancel}>
              <Text style={styles.cancelText}>Cancel</Text>
            </Pressable>
            <Pressable
              onPress={save}
              disabled={saving || fields.length === 0}
              style={[
                styles.apply,
                (saving || fields.length === 0) && styles.applyDisabled,
              ]}>
              {saving ? (
                <ActivityIndicator color={colors.white} />
              ) : (
                <Text style={styles.applyText}>Apply to router</Text>
              )}
            </Pressable>
          </View>
        </View>
      </View>

      <Modal
        visible={!!enumPicker}
        transparent
        animationType="fade"
        onRequestClose={() => setEnumPicker(null)}>
        <Pressable
          style={styles.pickerBackdrop}
          onPress={() => setEnumPicker(null)}>
          <View style={styles.pickerSheet}>
            <Text style={styles.pickerTitle}>
              {enumPicker
                ? CPE_EDIT_LABELS[enumPicker.key] || enumPicker.key
                : ''}
            </Text>
            <ScrollView style={styles.pickerList}>
              {(enumPicker?.options || []).map(option => {
                const selected = String(values[enumPicker?.key || '']) === option;
                return (
                  <Pressable
                    key={option}
                    onPress={() => {
                      if (enumPicker) {
                        patch(enumPicker.key, option);
                      }
                      setEnumPicker(null);
                    }}
                    style={[
                      styles.pickerItem,
                      selected && styles.pickerItemOn,
                    ]}>
                    <Text
                      style={[
                        styles.pickerItemText,
                        selected && styles.pickerItemTextOn,
                      ]}>
                      {CPE_EDIT_ENUM_LABELS[option] || option}
                    </Text>
                    {selected ? (
                      <Icon name="check" size={18} color={colors.primary} />
                    ) : null}
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>
        </Pressable>
      </Modal>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(0,0,0,0.35)',
  },
  backdrop: { ...StyleSheet.absoluteFillObject },
  sheet: {
    backgroundColor: colors.white,
    borderTopLeftRadius: 18,
    borderTopRightRadius: 18,
    maxHeight: '92%',
    paddingTop: 14,
  },
  head: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    paddingHorizontal: 16,
    marginBottom: 8,
  },
  title: {
    flex: 1,
    color: colors.text,
    fontSize: 17,
    fontWeight: '800',
  },
  progress: { marginBottom: 6 },
  scroll: { maxHeight: '100%' },
  content: { paddingHorizontal: 16, paddingBottom: 12, gap: 12 },
  fieldset: {
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingTop: 8,
    paddingBottom: 4,
  },
  legend: {
    alignSelf: 'flex-start',
    marginTop: -16,
    marginBottom: 6,
    paddingHorizontal: 6,
    backgroundColor: colors.white,
    color: colors.muted,
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.4,
    textTransform: 'uppercase',
  },
  row: {
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.line,
  },
  rowRo: { opacity: 0.85 },
  label: {
    color: colors.muted,
    fontSize: 12,
    fontWeight: '700',
    marginBottom: 6,
  },
  control: { gap: 6 },
  controlDisabled: { opacity: 0.55 },
  select: {
    minHeight: 42,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 10,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.white,
  },
  selectText: {
    color: colors.text,
    fontSize: 14,
    fontWeight: '600',
    flex: 1,
    marginRight: 8,
  },
  passwordWrap: {
    minHeight: 42,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 10,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.white,
  },
  input: {
    flex: 1,
    color: colors.text,
    fontSize: 14,
    fontWeight: '600',
    paddingVertical: 10,
  },
  inputBox: {
    minHeight: 42,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 10,
    paddingHorizontal: 12,
    color: colors.text,
    fontSize: 14,
    fontWeight: '600',
    backgroundColor: colors.white,
  },
  readOnly: { color: colors.muted, fontSize: 11, fontWeight: '600' },
  note: { color: colors.muted, fontSize: 12, lineHeight: 17 },
  error: { color: colors.bad, fontSize: 13, fontWeight: '700' },
  actions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 16,
    paddingTop: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.line,
  },
  cancel: { paddingHorizontal: 12, paddingVertical: 12 },
  cancelText: { color: colors.muted, fontWeight: '700', fontSize: 14 },
  apply: {
    backgroundColor: colors.primary,
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    minWidth: 140,
    alignItems: 'center',
  },
  applyDisabled: { opacity: 0.5 },
  applyText: { color: colors.white, fontWeight: '800', fontSize: 14 },
  pickerBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.4)',
    justifyContent: 'flex-end',
  },
  pickerSheet: {
    backgroundColor: colors.white,
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    maxHeight: '55%',
    paddingTop: 14,
    paddingBottom: 24,
  },
  pickerTitle: {
    paddingHorizontal: 16,
    marginBottom: 8,
    color: colors.text,
    fontWeight: '800',
    fontSize: 15,
  },
  pickerList: { paddingHorizontal: 8 },
  pickerItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 14,
    borderRadius: 10,
  },
  pickerItemOn: { backgroundColor: colors.primarySoft },
  pickerItemText: { color: colors.text, fontSize: 14, fontWeight: '600' },
  pickerItemTextOn: { color: colors.primary },
});
