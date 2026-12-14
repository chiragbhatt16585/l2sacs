import React from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { formatRelativeAgo } from '../api/devices';
import {
  formatInOut,
  formatOctets,
  formatPacketCount,
  formatSpeedLabel,
  formatUseInOut,
  neighborsForPort,
  portTypeLabel,
  switchLinkState,
  vlansForPort,
  type SwitchNeighbor,
  type SwitchPort,
  type SwitchVlan,
} from '../api/switches';
import { colors } from '../theme';
import { Icon } from './Icon';

export function SwitchPortDetailModal({
  port,
  vlans,
  neighbors,
  onClose,
}: {
  port: SwitchPort | null;
  vlans: SwitchVlan[];
  neighbors: SwitchNeighbor[];
  onClose: () => void;
}) {
  const insets = useSafeAreaInsets();
  const visible = port != null;
  if (!port) {
    return (
      <Modal visible={false} transparent onRequestClose={onClose}>
        <View />
      </Modal>
    );
  }

  const link = switchLinkState(port);
  const linkLabel =
    link === 'up' ? 'Up' : link === 'shut' ? 'Shut' : 'down';
  const linkColor =
    link === 'up' ? colors.good : link === 'shut' ? colors.text : colors.muted;
  const macCount = Number(port.mac_count) || 0;
  const portVlans = vlansForPort(vlans, port.id);
  const portNeighbors = neighborsForPort(neighbors, port.id);
  const neighborLabel =
    portNeighbors.length === 0
      ? 'none'
      : portNeighbors
          .map(
            row =>
              row.remote_name ||
              row.remote_ip ||
              row.chassis_id ||
              'neighbour',
          )
          .join(', ');

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent
      onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        <View
          style={[
            styles.sheet,
            { paddingBottom: Math.max(insets.bottom, 16) },
          ]}>
          <View style={styles.handle} />
          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.body}>
            <View style={styles.header}>
              <View style={{ flex: 1 }}>
                <Text style={styles.title}>
                  {port.port_name || `Port ${port.if_index || ''}`}
                </Text>
                <Text style={styles.subType}>
                  {portTypeLabel(port)}
                  {port.if_index != null ? ` · ifIndex ${port.if_index}` : ''}
                </Text>
                <Text style={styles.subMeta}>
                  {port.port_alias ? `${port.port_alias} · ` : ''}
                  <Text style={{ color: linkColor, fontWeight: '800' }}>
                    {linkLabel}
                  </Text>
                  {` · ${formatSpeedLabel(port.speed_mbps)} · read ${formatRelativeAgo(port.last_update)}`}
                </Text>
              </View>
              <View style={styles.headerActions}>
                <View style={styles.chip}>
                  <Icon name="chart" size={14} color={colors.primary} />
                  <Text style={styles.chipText}>Traffic</Text>
                </View>
                <View style={styles.chip}>
                  <Icon name="devices" size={14} color={colors.primary} />
                  <Text style={styles.chipText}>MACs ({macCount})</Text>
                </View>
                <Pressable onPress={onClose} hitSlop={10} style={styles.close}>
                  <Icon name="close" size={20} color={colors.muted} />
                </Pressable>
              </View>
            </View>

            {(port.alerts || []).map(alert => (
              <Text key={alert} style={styles.alertLine}>
                {alert}
              </Text>
            ))}

            <View style={styles.card}>
              <View style={styles.grid}>
                <Stat label="Bytes received" value={formatOctets(port.in_octets)} />
                <Stat label="Bytes sent" value={formatOctets(port.out_octets)} />
                <Stat label="Throughput in · out" value={formatInOut(port)} />
                <Stat label="Use in · out" value={formatUseInOut(port)} />
                <Stat label="In errors" value={String(port.in_errors ?? 0)} />
                <Stat label="Out errors" value={String(port.out_errors ?? 0)} />
                <Stat
                  label="CRC / FCS errors"
                  value={String(port.fcs_errors ?? 0)}
                />
                <Stat
                  label="Alignment errors"
                  value={String(port.align_errors ?? 0)}
                />
                <Stat
                  label="In discards"
                  value={String(port.in_discards ?? 0)}
                />
                <Stat
                  label="Out discards"
                  value={String(port.out_discards ?? 0)}
                />
                <Stat
                  label="Unicast in · out"
                  value={`${formatPacketCount(port.in_ucast)} · ${formatPacketCount(port.out_ucast)}`}
                />
                <Stat
                  label="Broadcast in · out"
                  value={`${formatPacketCount(port.in_bcast)} · ${formatPacketCount(port.out_bcast)}`}
                />
                <Stat
                  label="Multicast in · out"
                  value={`${formatPacketCount(port.in_mcast)} · ${formatPacketCount(port.out_mcast)}`}
                />
                <Stat
                  label="Errors in the last poll"
                  value={String(port.errors_delta ?? 0)}
                />
              </View>

              <View style={styles.divider} />

              <View style={styles.grid}>
                <Stat
                  label="PVID (native VLAN)"
                  value={port.pvid != null && port.pvid !== '' ? String(port.pvid) : '—'}
                />
                <View style={styles.stat}>
                  <Text style={styles.statLabel}>VLANs</Text>
                  {portVlans.length === 0 ? (
                    <Text style={styles.statValue}>none</Text>
                  ) : (
                    <View style={styles.vlanWrap}>
                      {portVlans.map(vlan => (
                        <View key={vlan.vlan_id} style={styles.vlanChip}>
                          <Text style={styles.vlanId}>{vlan.vlan_id}</Text>
                          <Text style={styles.vlanMode}>
                            {vlan.mode === 'u' ? 'U' : 'T'}
                          </Text>
                        </View>
                      ))}
                    </View>
                  )}
                </View>
                <Stat label="Neighbour (LLDP)" value={neighborLabel} />
              </View>

              <Text style={styles.noteLabel}>
                Our note{' '}
                <Text style={styles.noteEm}>
                  (kept here; the switch&apos;s own description is not changed)
                </Text>
              </Text>
              <View style={styles.noteRow}>
                <View style={styles.noteBox}>
                  <Text
                    style={
                      port.note ? styles.noteText : styles.notePlaceholder
                    }>
                    {port.note || 'e.g. Uplink to Jio POP, rack 2'}
                  </Text>
                </View>
                <View style={[styles.saveBtn, styles.saveDisabled]}>
                  <Text style={styles.saveText}>Save</Text>
                </View>
              </View>
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.stat}>
      <Text style={styles.statLabel}>{label}</Text>
      <Text style={styles.statValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(20,24,22,0.45)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: colors.bg,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    maxHeight: '92%',
    minHeight: '50%',
    paddingTop: 8,
  },
  handle: {
    alignSelf: 'center',
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.line,
    marginBottom: 8,
  },
  body: { paddingHorizontal: 14, paddingBottom: 24, gap: 12 },
  header: {
    flexDirection: 'row',
    gap: 10,
    alignItems: 'flex-start',
  },
  title: {
    color: colors.text,
    fontSize: 20,
    fontWeight: '800',
  },
  subType: {
    color: colors.muted,
    fontSize: 13,
    fontWeight: '700',
    marginTop: 2,
  },
  subMeta: {
    color: colors.muted,
    fontSize: 13,
    fontWeight: '600',
    marginTop: 4,
  },
  headerActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'flex-end',
    gap: 6,
    maxWidth: 160,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.primarySoft,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  chipText: {
    color: colors.primary,
    fontSize: 12,
    fontWeight: '800',
  },
  close: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.white,
  },
  alertLine: {
    color: colors.bad,
    fontWeight: '700',
    fontSize: 13,
  },
  card: {
    backgroundColor: colors.white,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 14,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  stat: {
    width: '47%',
  },
  statLabel: {
    color: colors.muted,
    fontSize: 11,
    fontWeight: '700',
  },
  statValue: {
    color: colors.text,
    fontSize: 15,
    fontWeight: '800',
    marginTop: 2,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: colors.line,
    marginVertical: 14,
  },
  vlanWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 4,
  },
  vlanChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.primarySoft,
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  vlanId: {
    color: colors.text,
    fontWeight: '800',
    fontSize: 13,
  },
  vlanMode: {
    color: colors.primary,
    fontWeight: '900',
    fontSize: 11,
  },
  noteLabel: {
    color: colors.muted,
    fontSize: 12,
    marginTop: 16,
    marginBottom: 6,
    fontWeight: '600',
  },
  noteEm: {
    fontStyle: 'italic',
    fontWeight: '500',
  },
  noteRow: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
  },
  noteBox: {
    flex: 1,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: '#f7f9f8',
  },
  noteText: {
    color: colors.text,
    fontSize: 13,
    fontWeight: '600',
  },
  notePlaceholder: {
    color: colors.muted,
    fontSize: 13,
  },
  saveBtn: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: colors.primary,
  },
  saveDisabled: {
    backgroundColor: '#c5ccc8',
  },
  saveText: {
    color: colors.white,
    fontWeight: '800',
    fontSize: 13,
  },
});
