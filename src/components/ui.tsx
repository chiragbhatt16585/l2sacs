import React from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type KeyboardTypeOptions,
} from 'react-native';
import { Icon, type IconName } from './Icon';
import { colors, toneColor, toneSoft, type Tone } from '../theme';

export function Card({ children }: { children: React.ReactNode }) {
  return <View style={styles.card}>{children}</View>;
}

export function Pill({ label, tone = 'muted' }: { label: string; tone?: Tone }) {
  return (
    <View style={[styles.pill, { backgroundColor: toneSoft[tone] }]}>
      <Text style={[styles.pillText, { color: toneColor[tone] }]}>{label}</Text>
    </View>
  );
}

export function Button({
  label,
  onPress,
  icon,
  tone = 'primary',
  disabled,
}: {
  label: string;
  onPress?: () => void;
  icon?: IconName;
  tone?: 'primary' | 'ghost' | 'danger';
  disabled?: boolean;
}) {
  const palette =
    tone === 'danger'
      ? styles.btnDanger
      : tone === 'ghost'
        ? styles.btnGhost
        : styles.btnPrimary;
  const textColor = tone === 'ghost' ? colors.primary : colors.white;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [
        styles.btn,
        palette,
        disabled && styles.btnDisabled,
        pressed && !disabled && styles.pressed,
      ]}>
      {icon ? <Icon name={icon} size={18} color={textColor} /> : null}
      <Text style={[styles.btnText, { color: textColor }]}>{label}</Text>
    </Pressable>
  );
}

export function SearchField({
  value,
  onChangeText,
  placeholder,
}: {
  value: string;
  onChangeText: (value: string) => void;
  placeholder: string;
}) {
  return (
    <View style={styles.search}>
      <Icon name="search" size={18} color={colors.muted} />
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={colors.muted}
        style={styles.searchInput}
        autoCapitalize="none"
        autoCorrect={false}
      />
    </View>
  );
}

export function Chips({
  options,
  value,
  onChange,
}: {
  options: { id: string; label: string }[];
  value: string;
  onChange: (id: string) => void;
}) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.chips}>
      {options.map(option => {
        const on = option.id === value;
        return (
          <Pressable
            key={option.id}
            onPress={() => onChange(option.id)}
            style={[styles.chip, on && styles.chipOn]}>
            <Text style={[styles.chipText, on && styles.chipTextOn]}>
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

export function Stat({
  label,
  value,
  tone = 'info',
  onPress,
}: {
  label: string;
  value: string | number;
  tone?: Tone;
  onPress?: () => void;
}) {
  return (
    <Pressable onPress={onPress} style={styles.stat}>
      <Text style={[styles.statValue, { color: toneColor[tone] }]}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </Pressable>
  );
}

export function StackedBar({
  parts,
}: {
  parts: {
    value: number;
    color: string;
    label: string;
    onPress?: () => void;
  }[];
}) {
  return (
    <View>
      <View style={styles.barTrack}>
        {parts.map(part =>
          part.value > 0 ? (
            <Pressable
              key={part.label}
              onPress={part.onPress}
              disabled={!part.onPress}
              style={[
                styles.barFill,
                { flex: part.value, backgroundColor: part.color },
              ]}
            />
          ) : null,
        )}
      </View>
      <View style={styles.legend}>
        {parts.map(part => (
          <Pressable
            key={part.label}
            onPress={part.onPress}
            disabled={!part.onPress}
            style={({ pressed }) => [
              styles.legendItem,
              part.onPress ? styles.legendClickable : null,
              pressed && part.onPress ? styles.legendPressed : null,
            ]}>
            <View style={[styles.dot, { backgroundColor: part.color }]} />
            <Text
              style={[
                styles.legendText,
                part.onPress ? styles.legendLink : null,
              ]}>
              {part.label} {part.value.toLocaleString()}
            </Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

export function Section({ title, action }: { title: string; action?: string }) {
  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>{title}</Text>
      {action ? <Text style={styles.sectionAction}>{action}</Text> : null}
    </View>
  );
}

export function Kv({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.kv}>
      <Text style={styles.kvLabel}>{label}</Text>
      <Text style={styles.kvValue}>{value}</Text>
    </View>
  );
}

export function Field({
  label,
  value,
  onChangeText,
  placeholder,
  secure,
  keyboardType,
}: {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  placeholder?: string;
  secure?: boolean;
  keyboardType?: KeyboardTypeOptions;
}) {
  return (
    <View style={styles.field}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={colors.muted}
        secureTextEntry={secure}
        keyboardType={keyboardType}
        autoCapitalize="none"
        style={styles.fieldInput}
      />
    </View>
  );
}

export function Empty({ text }: { text: string }) {
  return <Text style={styles.empty}>{text}</Text>;
}

export function MenuRow({
  icon,
  title,
  hint,
  onPress,
}: {
  icon: IconName;
  title: string;
  hint: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.menu, pressed && styles.pressed]}>
      <View style={styles.menuIcon}>
        <Icon name={icon} size={20} color={colors.primary} />
      </View>
      <View style={styles.menuBody}>
        <Text style={styles.menuTitle}>{title}</Text>
        <Text style={styles.menuHint}>{hint}</Text>
      </View>
      <Icon name="chevron" size={20} color={colors.muted} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.card,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 14,
    marginBottom: 12,
  },
  pill: {
    alignSelf: 'flex-start',
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  pillText: {
    fontSize: 12,
    fontWeight: '700',
  },
  btn: {
    minHeight: 46,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: 14,
  },
  btnPrimary: { backgroundColor: colors.primary },
  btnDanger: { backgroundColor: colors.bad },
  btnGhost: {
    backgroundColor: colors.primarySoft,
    borderWidth: 1,
    borderColor: '#c9d7f2',
  },
  btnDisabled: { opacity: 0.45 },
  btnText: { fontSize: 15, fontWeight: '700' },
  pressed: { opacity: 0.86 },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.card,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.line,
    paddingHorizontal: 12,
    marginBottom: 12,
  },
  searchInput: {
    flex: 1,
    height: 44,
    color: colors.text,
    fontSize: 15,
  },
  chips: { gap: 8, paddingBottom: 12 },
  chip: {
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.card,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  chipOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipText: { color: colors.text, fontSize: 13, fontWeight: '600' },
  chipTextOn: { color: colors.white },
  stat: {
    flex: 1,
    backgroundColor: colors.card,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.line,
    paddingVertical: 12,
    paddingHorizontal: 8,
    minWidth: 0,
  },
  statValue: { fontSize: 22, fontWeight: '700' },
  statLabel: { marginTop: 2, color: colors.muted, fontSize: 12, fontWeight: '600' },
  barTrack: {
    height: 10,
    borderRadius: 99,
    overflow: 'hidden',
    flexDirection: 'row',
    backgroundColor: '#e6ece9',
  },
  barFill: { height: '100%' },
  legend: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 8 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  legendClickable: {
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 4,
    backgroundColor: '#f4f7fb',
  },
  legendPressed: { opacity: 0.75 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  legendText: { color: colors.muted, fontSize: 12, fontWeight: '600' },
  legendLink: { color: colors.primary },
  section: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    marginBottom: 8,
    marginTop: 4,
  },
  sectionTitle: { fontSize: 16, fontWeight: '700', color: colors.text },
  sectionAction: { color: colors.primary, fontSize: 13, fontWeight: '700' },
  kv: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
    paddingVertical: 7,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.line,
  },
  kvLabel: { color: colors.muted, fontSize: 13, flex: 1 },
  kvValue: {
    color: colors.text,
    fontSize: 13,
    fontWeight: '600',
    flex: 1.2,
    textAlign: 'right',
  },
  field: { marginBottom: 12 },
  fieldLabel: {
    color: colors.muted,
    fontSize: 12,
    fontWeight: '700',
    marginBottom: 6,
  },
  fieldInput: {
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 10,
    paddingHorizontal: 12,
    height: 46,
    color: colors.text,
    backgroundColor: colors.white,
    fontSize: 15,
  },
  empty: {
    color: colors.muted,
    textAlign: 'center',
    paddingVertical: 28,
    fontSize: 14,
  },
  menu: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: colors.card,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 12,
    marginBottom: 8,
  },
  menuIcon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuBody: { flex: 1 },
  menuTitle: { color: colors.text, fontSize: 15, fontWeight: '700' },
  menuHint: { color: colors.muted, fontSize: 12, marginTop: 2 },
});
