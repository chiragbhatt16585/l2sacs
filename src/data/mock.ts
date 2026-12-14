import type { Tone } from '../theme';

export type CpePreset =
  | 'all'
  | 'online'
  | 'recent'
  | 'stale'
  | 'weak'
  | 'hot'
  | 'wan';

export type Cpe = {
  id: string;
  username: string;
  customer: string;
  mobile: string;
  status: 'online' | 'offline';
  offlineFor?: 'recent' | 'stale';
  franchisee: string;
  zone: string;
  city: string;
  account: 'Active' | 'Suspended';
  vendor: string;
  model: string;
  serial: string;
  firmware: string;
  wanIp: string;
  ipv6: string;
  wan: 'up' | 'down' | 'unknown';
  rx: number | null;
  oltRx: number | null;
  cpu: number;
  mem: number;
  temp: number;
  uptime: string;
  lastInform: string;
  ssid: string;
  wifiPassword: string;
  channel: string;
  oltId: string;
  pon: string;
};

export type Station = {
  id: string;
  cpeId: string;
  name: string;
  mac: string;
  ip: string;
  band: '2.4 GHz' | '5 GHz' | 'Ethernet';
  rssi: string;
  online: boolean;
};

export type Onu = {
  id: string;
  name: string;
  status: 'online' | 'offline';
  model: string;
  type: string;
  mac: string;
  serial: string;
  rx: number | null;
  tx: number | null;
  distance: string;
  temp: number | null;
  voltage: string;
  bias: string;
  oltId: string;
  pon: string;
  index: string;
  since: string;
  lastDown: string;
  username: string;
};

export type PonPort = {
  name: string;
  status: 'up' | 'down';
  onus: number;
  tx: number;
  rx: number | null;
};

export type Uplink = {
  name: string;
  status: 'up' | 'down';
  speed: string;
  rxMbps: number;
  txMbps: number;
  errors: number;
};

export type Olt = {
  id: string;
  name: string;
  brand: string;
  model: string;
  ip: string;
  serial: string;
  reachable: boolean;
  sw: string;
  uptime: string;
  cpu: number;
  mem: number;
  temp: number;
  onusOnline: number;
  onusTotal: number;
  pons: PonPort[];
  uplinks: Uplink[];
  note?: string;
};

export type SwitchPort = {
  name: string;
  status: 'up' | 'down';
  speed: string;
  rxMbps: number;
  vlan: string;
  sfpRx: number | null;
};

export type NetworkSwitch = {
  id: string;
  name: string;
  model: string;
  ip: string;
  mac: string;
  reachable: boolean;
  cpu: number;
  mem: number;
  location: string;
  lastPoll: string;
  ports: SwitchPort[];
  macs: { mac: string; port: string; vlan: string; seen: string }[];
};

export type AlertItem = {
  id: string;
  severity: 'Critical' | 'Warning' | 'Info';
  title: string;
  device: string;
  detail: string;
  when: string;
  open: boolean;
  kind: string;
};

export type Delivery = {
  id: string;
  when: string;
  status: 'Sent' | 'Failed' | 'Queued';
  channel: 'Telegram' | 'Email';
  recipient: string;
  alert: string;
  severity: 'Critical' | 'Warning' | 'Info';
  tries: number;
  note: string;
};

export type CpeTask = {
  id: string;
  serial: string;
  summary: string;
  status: 'Waiting' | 'Done' | 'Verified' | 'Fault' | 'Failed';
  by: string;
  when: string;
  kind: string;
};

export type FirmwareFile = {
  id: string;
  model: string;
  productClass: string;
  version: string;
  manufacturer: string;
  notes: string;
  uploadedBy: string;
  date: string;
};

export type Admin = {
  id: string;
  login: string;
  name: string;
  email: string;
  mobile: string;
  role: 'SuperAdmin' | 'Admin';
  active: boolean;
};

export type AlertRule = {
  id: string;
  name: string;
  description: string;
  severity: 'Critical' | 'Warning' | 'Info';
  enabled: boolean;
  range: string;
  open: number;
};

export const operator = {
  name: 'DNA Infotel',
  admin: 'noc.demo',
  adminName: 'NOC Demo',
};

export const cpes: Cpe[] = [
  {
    id: 'cpe-1',
    username: 'andheri.meera',
    customer: 'Meera Kulkarni',
    mobile: '98200 11021',
    status: 'online',
    franchisee: 'Andheri',
    zone: 'West',
    city: 'Mumbai',
    account: 'Active',
    vendor: 'Syrotech',
    model: 'SY-GPON-2010-WADONT',
    serial: 'SYRT24001821',
    firmware: 'V2.1.08-261009',
    wanIp: '100.64.12.21',
    ipv6: '2401:4900:ab12::21',
    wan: 'up',
    rx: -18.4,
    oltRx: -19.1,
    cpu: 22,
    mem: 41,
    temp: 46,
    uptime: '11d 4h',
    lastInform: '2 min ago',
    ssid: 'DNA-Meera',
    wifiPassword: 'demo-only',
    channel: '6 / 36',
    oltId: 'olt-1',
    pon: '0/1/3',
  },
  {
    id: 'cpe-2',
    username: 'andheri.rahul',
    customer: 'Rahul Deshmukh',
    mobile: '98191 22018',
    status: 'online',
    franchisee: 'Andheri',
    zone: 'West',
    city: 'Mumbai',
    account: 'Active',
    vendor: 'Syrotech',
    model: 'SY-GPON-2010-WADONT',
    serial: 'SYRT24004402',
    firmware: 'V2.0.14-250611',
    wanIp: '100.64.12.44',
    ipv6: '—',
    wan: 'up',
    rx: -27.6,
    oltRx: -26.8,
    cpu: 38,
    mem: 55,
    temp: 52,
    uptime: '2d 6h',
    lastInform: '4 min ago',
    ssid: 'DNA-Rahul',
    wifiPassword: 'demo-only',
    channel: '1 / 40',
    oltId: 'olt-1',
    pon: '0/1/5',
  },
  {
    id: 'cpe-3',
    username: 'thane.pooja',
    customer: 'Pooja Patil',
    mobile: '97654 33012',
    status: 'offline',
    offlineFor: 'recent',
    franchisee: 'Thane',
    zone: 'Central',
    city: 'Thane',
    account: 'Active',
    vendor: 'VSOL',
    model: 'V2802DAC',
    serial: 'VSOL8831201',
    firmware: 'V3.4.1',
    wanIp: '100.64.20.8',
    ipv6: '—',
    wan: 'unknown',
    rx: -21.2,
    oltRx: -22.0,
    cpu: 18,
    mem: 36,
    temp: 44,
    uptime: '—',
    lastInform: '3 h ago',
    ssid: 'DNA-Pooja',
    wifiPassword: 'demo-only',
    channel: '11',
    oltId: 'olt-2',
    pon: '0/2/1',
  },
  {
    id: 'cpe-4',
    username: 'borivali.amit',
    customer: 'Amit Shah',
    mobile: '98920 44110',
    status: 'offline',
    offlineFor: 'stale',
    franchisee: 'Borivali',
    zone: 'North',
    city: 'Mumbai',
    account: 'Suspended',
    vendor: 'Huawei',
    model: 'EG8145V5',
    serial: 'HWTC9A221100',
    firmware: 'V5R020C10',
    wanIp: '—',
    ipv6: '—',
    wan: 'down',
    rx: null,
    oltRx: null,
    cpu: 0,
    mem: 0,
    temp: 0,
    uptime: '—',
    lastInform: '2 d ago',
    ssid: 'DNA-Amit',
    wifiPassword: 'demo-only',
    channel: '—',
    oltId: 'olt-3',
    pon: '0/1/2',
  },
  {
    id: 'cpe-5',
    username: 'thane.nisha',
    customer: 'Nisha Iyer',
    mobile: '97020 11880',
    status: 'online',
    franchisee: 'Thane',
    zone: 'Central',
    city: 'Thane',
    account: 'Active',
    vendor: 'Nokia',
    model: 'G-2425G-A',
    serial: 'ALCLF2B10021',
    firmware: '3FE49362HJIJ12',
    wanIp: '100.64.20.19',
    ipv6: '2401:4900:ac20::19',
    wan: 'up',
    rx: -19.8,
    oltRx: -20.4,
    cpu: 86,
    mem: 81,
    temp: 68,
    uptime: '18d 2h',
    lastInform: '1 min ago',
    ssid: 'DNA-Nisha',
    wifiPassword: 'demo-only',
    channel: '6 / 48',
    oltId: 'olt-2',
    pon: '0/2/4',
  },
  {
    id: 'cpe-6',
    username: 'vashi.karan',
    customer: 'Karan Mehta',
    mobile: '99300 22119',
    status: 'online',
    franchisee: 'Vashi',
    zone: 'Navi Mumbai',
    city: 'Navi Mumbai',
    account: 'Active',
    vendor: 'Syrotech',
    model: 'SY-GPON-1110',
    serial: 'SYRT25001004',
    firmware: 'V1.8.02-260101',
    wanIp: '100.64.30.6',
    ipv6: '—',
    wan: 'down',
    rx: -20.1,
    oltRx: -20.6,
    cpu: 31,
    mem: 48,
    temp: 49,
    uptime: '6d 1h',
    lastInform: '6 min ago',
    ssid: 'DNA-Karan',
    wifiPassword: 'demo-only',
    channel: '1 / 44',
    oltId: 'olt-1',
    pon: '0/1/8',
  },
  {
    id: 'cpe-7',
    username: 'andheri.sneha',
    customer: 'Sneha Rao',
    mobile: '98111 77820',
    status: 'online',
    franchisee: 'Andheri',
    zone: 'West',
    city: 'Mumbai',
    account: 'Active',
    vendor: 'VSOL',
    model: 'V2802DAC',
    serial: 'VSOL9011440',
    firmware: 'V3.4.1',
    wanIp: '100.64.12.77',
    ipv6: '—',
    wan: 'up',
    rx: null,
    oltRx: -23.4,
    cpu: 27,
    mem: 44,
    temp: 47,
    uptime: '9h',
    lastInform: '8 min ago',
    ssid: 'DNA-Sneha',
    wifiPassword: 'demo-only',
    channel: '11 / 36',
    oltId: 'olt-1',
    pon: '0/1/6',
  },
  {
    id: 'cpe-8',
    username: 'vashi.leena',
    customer: 'Leena D’Souza',
    mobile: '98211 90912',
    status: 'online',
    franchisee: 'Vashi',
    zone: 'Navi Mumbai',
    city: 'Navi Mumbai',
    account: 'Active',
    vendor: 'Huawei',
    model: 'EG8145V5',
    serial: 'HWTC9C330218',
    firmware: 'V5R021C00',
    wanIp: '100.64.30.14',
    ipv6: '2401:4900:ad30::14',
    wan: 'up',
    rx: -16.9,
    oltRx: -17.4,
    cpu: 19,
    mem: 33,
    temp: 43,
    uptime: '4h',
    lastInform: '1 min ago',
    ssid: 'DNA-Leena',
    wifiPassword: 'demo-only',
    channel: '6 / 40',
    oltId: 'olt-1',
    pon: '0/1/2',
  },
];

export const stations: Station[] = [
  { id: 'st-1', cpeId: 'cpe-1', name: 'Meera-iPhone', mac: 'A4:83:E7:11:20:01', ip: '192.168.1.21', band: '5 GHz', rssi: '-48 dBm', online: true },
  { id: 'st-2', cpeId: 'cpe-1', name: 'Living-room-TV', mac: 'B8:27:EB:10:00:12', ip: '192.168.1.40', band: 'Ethernet', rssi: '—', online: true },
  { id: 'st-3', cpeId: 'cpe-2', name: 'Rahul-Laptop', mac: '3C:22:FB:88:10:44', ip: '192.168.1.15', band: '2.4 GHz', rssi: '-71 dBm', online: true },
  { id: 'st-4', cpeId: 'cpe-5', name: 'Nisha-Pixel', mac: 'F4:F5:D8:22:19:08', ip: '192.168.1.8', band: '5 GHz', rssi: '-54 dBm', online: true },
  { id: 'st-5', cpeId: 'cpe-5', name: 'Kids-Tab', mac: '9C:2E:A1:55:01:90', ip: '192.168.1.9', band: '2.4 GHz', rssi: '-67 dBm', online: true },
  { id: 'st-6', cpeId: 'cpe-6', name: 'Karan-Phone', mac: 'D0:03:4B:19:30:06', ip: '192.168.1.11', band: '5 GHz', rssi: '-52 dBm', online: false },
  { id: 'st-7', cpeId: 'cpe-8', name: 'Leena-Mac', mac: 'F0:18:98:44:14:02', ip: '192.168.1.4', band: '5 GHz', rssi: '-46 dBm', online: true },
  { id: 'st-8', cpeId: 'cpe-7', name: 'Sneha-Echo', mac: '68:37:E9:01:77:20', ip: '192.168.1.50', band: '2.4 GHz', rssi: '-61 dBm', online: true },
];

export const onus: Onu[] = [
  { id: 'onu-1', name: 'andheri.meera', status: 'online', model: 'SY-GPON-2010', type: 'HGU', mac: '48:7D:2E:10:18:21', serial: 'SYRT24001821', rx: -18.4, tx: 2.1, distance: '1.8 km', temp: 47, voltage: '3.28 V', bias: '14 mA', oltId: 'olt-1', pon: '0/1/3', index: '3', since: '11d', lastDown: '12 Nov', username: 'andheri.meera' },
  { id: 'onu-2', name: 'andheri.rahul', status: 'online', model: 'SY-GPON-2010', type: 'HGU', mac: '48:7D:2E:10:44:02', serial: 'SYRT24004402', rx: -27.6, tx: 1.6, distance: '6.4 km', temp: 53, voltage: '3.22 V', bias: '18 mA', oltId: 'olt-1', pon: '0/1/5', index: '5', since: '2d', lastDown: '29 Nov', username: 'andheri.rahul' },
  { id: 'onu-3', name: 'thane.pooja', status: 'offline', model: 'V2802DAC', type: 'HGU', mac: '80:07:1B:88:12:01', serial: 'VSOL8831201', rx: -21.2, tx: 2.0, distance: '3.1 km', temp: 44, voltage: '3.30 V', bias: '13 mA', oltId: 'olt-2', pon: '0/2/1', index: '1', since: '—', lastDown: '3 h ago', username: 'thane.pooja' },
  { id: 'onu-4', name: 'thane.nisha', status: 'online', model: 'G-2425G-A', type: 'HGU', mac: 'E0:70:EA:22:10:21', serial: 'ALCLF2B10021', rx: -19.8, tx: 2.3, distance: '2.4 km', temp: 61, voltage: '3.26 V', bias: '16 mA', oltId: 'olt-2', pon: '0/2/4', index: '4', since: '18d', lastDown: '13 Nov', username: 'thane.nisha' },
  { id: 'onu-5', name: 'vashi.leena', status: 'online', model: 'EG8145V5', type: 'HGU', mac: '2C:AB:00:33:02:18', serial: 'HWTC9C330218', rx: -16.9, tx: 2.4, distance: '0.9 km', temp: 42, voltage: '3.31 V', bias: '12 mA', oltId: 'olt-1', pon: '0/1/2', index: '2', since: '4h', lastDown: 'never', username: 'vashi.leena' },
  { id: 'onu-6', name: 'borivali.amit', status: 'offline', model: 'EG8145V5', type: 'HGU', mac: '2C:AB:00:22:11:00', serial: 'HWTC9A221100', rx: null, tx: null, distance: '4.2 km', temp: null, voltage: '—', bias: '—', oltId: 'olt-3', pon: '0/1/2', index: '2', since: '—', lastDown: '2 d ago', username: 'borivali.amit' },
];

export const olts: Olt[] = [
  {
    id: 'olt-1',
    name: 'OLT-Andheri-01',
    brand: 'VSOL',
    model: 'V1600G1',
    ip: '10.20.1.11',
    serial: 'VSOL-OLT-011',
    reachable: true,
    sw: 'V2.2.6',
    uptime: '86d',
    cpu: 34,
    mem: 48,
    temp: 51,
    onusOnline: 186,
    onusTotal: 192,
    pons: [
      { name: 'PON 0/1/1', status: 'up', onus: 28, tx: 4.8, rx: -19.2 },
      { name: 'PON 0/1/2', status: 'up', onus: 31, tx: 4.6, rx: -17.4 },
      { name: 'PON 0/1/3', status: 'up', onus: 24, tx: 4.7, rx: -18.4 },
      { name: 'PON 0/1/5', status: 'up', onus: 22, tx: 3.9, rx: -27.6 },
    ],
    uplinks: [
      { name: 'GE 0/0/1', status: 'up', speed: '10 Gbps', rxMbps: 2140, txMbps: 860, errors: 0 },
      { name: 'GE 0/0/2', status: 'up', speed: '10 Gbps', rxMbps: 40, txMbps: 12, errors: 0 },
    ],
  },
  {
    id: 'olt-2',
    name: 'OLT-Thane-02',
    brand: 'Huawei',
    model: 'MA5800-X2',
    ip: '10.20.2.11',
    serial: 'HW-OLT-202',
    reachable: true,
    sw: 'MA5800V100R020',
    uptime: '40d',
    cpu: 62,
    mem: 71,
    temp: 64,
    onusOnline: 140,
    onusTotal: 154,
    note: 'PON 0/2/6 RX out of range',
    pons: [
      { name: 'PON 0/2/1', status: 'up', onus: 36, tx: 5.1, rx: -21.2 },
      { name: 'PON 0/2/4', status: 'up', onus: 29, tx: 4.9, rx: -19.8 },
      { name: 'PON 0/2/6', status: 'up', onus: 18, tx: 3.2, rx: -29.4 },
      { name: 'PON 0/2/8', status: 'down', onus: 0, tx: 0, rx: null },
    ],
    uplinks: [
      { name: 'Uplink 0/3/0', status: 'up', speed: '10 Gbps', rxMbps: 1680, txMbps: 720, errors: 4 },
    ],
  },
  {
    id: 'olt-3',
    name: 'OLT-Borivali-03',
    brand: 'VSOL',
    model: 'V1600D',
    ip: '10.20.3.11',
    serial: 'VSOL-OLT-033',
    reachable: false,
    sw: 'V2.1.1',
    uptime: '—',
    cpu: 0,
    mem: 0,
    temp: 0,
    onusOnline: 0,
    onusTotal: 64,
    note: 'No ping reply — SNMP polls paused',
    pons: [
      { name: 'PON 0/1/1', status: 'down', onus: 0, tx: 0, rx: null },
      { name: 'PON 0/1/2', status: 'down', onus: 0, tx: 0, rx: null },
    ],
    uplinks: [
      { name: 'GE 0/0/1', status: 'down', speed: '—', rxMbps: 0, txMbps: 0, errors: 0 },
    ],
  },
];

export const switches: NetworkSwitch[] = [
  {
    id: 'sw-1',
    name: 'SW-Andheri-Core',
    model: 'Huawei S5735',
    ip: '10.20.1.2',
    mac: '00:1A:2B:10:01:02',
    reachable: true,
    cpu: 21,
    mem: 39,
    location: 'Andheri POP',
    lastPoll: '1 min ago',
    ports: [
      { name: 'XGE 0/0/1', status: 'up', speed: '10 Gbps', rxMbps: 2200, vlan: 'trunk', sfpRx: -6.2 },
      { name: 'XGE 0/0/2', status: 'up', speed: '10 Gbps', rxMbps: 640, vlan: 'trunk', sfpRx: -7.1 },
      { name: 'GE 0/0/8', status: 'down', speed: '—', rxMbps: 0, vlan: '120', sfpRx: null },
    ],
    macs: [
      { mac: '48:7D:2E:10:18:21', port: 'GE 0/0/3', vlan: '210', seen: '2 min ago' },
      { mac: 'B8:27:EB:10:00:12', port: 'GE 0/0/3', vlan: '210', seen: '6 min ago' },
    ],
  },
  {
    id: 'sw-2',
    name: 'SW-Thane-Agg',
    model: 'BDCOM S2528',
    ip: '10.20.2.2',
    mac: '00:1A:2B:20:02:02',
    reachable: true,
    cpu: 44,
    mem: 58,
    location: 'Thane POP',
    lastPoll: '4 min ago',
    ports: [
      { name: 'GE 0/0/1', status: 'up', speed: '1 Gbps', rxMbps: 410, vlan: 'trunk', sfpRx: -11.4 },
      { name: 'GE 0/0/4', status: 'up', speed: '1 Gbps', rxMbps: 88, vlan: '40', sfpRx: -18.2 },
    ],
    macs: [
      { mac: 'E0:70:EA:22:10:21', port: 'GE 0/0/4', vlan: '40', seen: '5 min ago' },
    ],
  },
];

export const alerts: AlertItem[] = [
  { id: 'al-1', severity: 'Critical', title: 'ONU RX out of range', device: 'andheri.rahul', detail: 'RX -27.6 dBm on OLT-Andheri-01 PON 0/1/5', when: '12 min ago', open: true, kind: 'Optical' },
  { id: 'al-2', severity: 'Critical', title: 'OLT unreachable', device: 'OLT-Borivali-03', detail: 'No ping reply. SNMP polls are paused.', when: '26 min ago', open: true, kind: 'Reachability' },
  { id: 'al-3', severity: 'Warning', title: 'CPU or memory 80%+', device: 'thane.nisha', detail: 'CPU 86% · memory 81% · optic 68 °C', when: '41 min ago', open: true, kind: 'Health' },
  { id: 'al-4', severity: 'Warning', title: 'WAN down', device: 'vashi.karan', detail: 'Router is online but Internet (WAN) is down.', when: '1 h ago', open: true, kind: 'WAN' },
  { id: 'al-5', severity: 'Warning', title: 'ONU deregister', device: 'thane.pooja', detail: 'Last went down 3 h ago. No inform since.', when: '3 h ago', open: true, kind: 'ONU' },
  { id: 'al-6', severity: 'Info', title: 'New CPE this month', device: 'vashi.leena', detail: 'EG8145V5 checked in and was auto-configured.', when: '4 h ago', open: false, kind: 'Provision' },
  { id: 'al-7', severity: 'Info', title: 'ONU up', device: 'andheri.sneha', detail: 'ONU registered on PON 0/1/6. No RX reading yet.', when: '9 h ago', open: false, kind: 'ONU' },
];

export const deliveries: Delivery[] = [
  { id: 'd1', when: '12:41', status: 'Sent', channel: 'Telegram', recipient: 'NOC Thane', alert: 'ONU RX out of range', severity: 'Critical', tries: 1, note: 'Delivered' },
  { id: 'd2', when: '12:28', status: 'Sent', channel: 'Email', recipient: 'noc@dnainfotel.example', alert: 'OLT unreachable', severity: 'Critical', tries: 1, note: 'Delivered' },
  { id: 'd3', when: '11:55', status: 'Failed', channel: 'Telegram', recipient: 'Franchisee Andheri', alert: 'WAN down', severity: 'Warning', tries: 3, note: 'Bot was blocked by the user' },
  { id: 'd4', when: '09:10', status: 'Sent', channel: 'Email', recipient: 'ops@dnainfotel.example', alert: 'CPU or memory 80%+', severity: 'Warning', tries: 1, note: 'Delivered' },
  { id: 'd5', when: '08:02', status: 'Queued', channel: 'Email', recipient: 'night@dnainfotel.example', alert: 'ONU deregister', severity: 'Warning', tries: 0, note: 'Waiting for SMTP' },
];

export const tasks: CpeTask[] = [
  { id: 't1', serial: 'SYRT24004402', summary: 'Wi-Fi password change', status: 'Verified', by: 'noc.demo', when: 'Today 11:20', kind: 'Wi-Fi' },
  { id: 't2', serial: 'ALCLF2B10021', summary: 'Reboot', status: 'Done', by: 'noc.demo', when: 'Today 10:02', kind: 'Reboot' },
  { id: 't3', serial: 'SYRT25001004', summary: 'PPPoE password refresh', status: 'Waiting', by: 'l2s.sync', when: 'Today 09:40', kind: 'WAN' },
  { id: 't4', serial: 'HWTC9C330218', summary: 'Firmware V5R021C00', status: 'Fault', by: 'noc.demo', when: 'Yesterday', kind: 'Firmware' },
  { id: 't5', serial: 'VSOL9011440', summary: 'Refresh parameters', status: 'Failed', by: 'acs.poll', when: 'Yesterday', kind: 'Refresh' },
];

export const firmwareSeed: FirmwareFile[] = [
  { id: 'fw-1', model: 'SY-GPON-2010-WADONT', productClass: 'SY-GPON-2010-WADONT', version: 'V2.1.08-261009', manufacturer: 'Syrotech', notes: 'Fixes weak 5 GHz throughput', uploadedBy: 'noc.demo', date: '12 Nov 2026' },
  { id: 'fw-2', model: 'V2802DAC', productClass: 'V2802DAC', version: 'V3.4.1', manufacturer: 'VSOL', notes: 'Current stable', uploadedBy: 'noc.demo', date: '02 Oct 2026' },
  { id: 'fw-3', model: 'EG8145V5', productClass: 'EG8145V5', version: 'V5R021C00', manufacturer: 'Huawei', notes: 'Pilot only', uploadedBy: 'noc.demo', date: '28 Nov 2026' },
];

export const adminSeed: Admin[] = [
  { id: 'a1', login: 'noc.demo', name: 'NOC Demo', email: 'noc@dnainfotel.example', mobile: '98111 00001', role: 'SuperAdmin', active: true },
  { id: 'a2', login: 'thane.ops', name: 'Thane Ops', email: 'thane@dnainfotel.example', mobile: '98111 00022', role: 'Admin', active: true },
  { id: 'a3', login: 'vendor.view', name: 'Vendor View', email: 'vendor@dnainfotel.example', mobile: '98111 00090', role: 'Admin', active: false },
];

export const ruleSeed: AlertRule[] = [
  { id: 'r1', name: 'ONU RX low', description: 'Alert when optical RX is outside the allowed range.', severity: 'Critical', enabled: true, range: 'Low -27 dBm · High -8 dBm', open: 1 },
  { id: 'r2', name: 'ONU power off', description: 'Create an alert when an ONU is powered off.', severity: 'Warning', enabled: true, range: 'Dying gasp / power off', open: 1 },
  { id: 'r3', name: 'OLT unreachable', description: 'No ping reply pauses SNMP polls.', severity: 'Critical', enabled: true, range: '3 missed pings', open: 1 },
  { id: 'r4', name: 'CPE offline over 24 h', description: 'No inform for a day.', severity: 'Info', enabled: false, range: '24 hours', open: 0 },
];

export function rxTone(rx: number | null): Tone {
  if (rx == null) {
    return 'muted';
  }
  if (rx >= -24) {
    return 'good';
  }
  if (rx >= -27) {
    return 'warn';
  }
  return 'bad';
}

export function dbm(rx: number | null) {
  return rx == null ? 'no reading' : `${rx.toFixed(1)} dBm`;
}

export function oltById(id: string) {
  return olts.find(item => item.id === id);
}

export function cpeById(id: string) {
  return cpes.find(item => item.id === id);
}

export function matchesPreset(cpe: Cpe, preset: CpePreset) {
  if (preset === 'online') {
    return cpe.status === 'online';
  }
  if (preset === 'recent') {
    return cpe.offlineFor === 'recent';
  }
  if (preset === 'stale') {
    return cpe.offlineFor === 'stale';
  }
  if (preset === 'weak') {
    return rxTone(cpe.rx) === 'bad' || rxTone(cpe.rx) === 'warn';
  }
  if (preset === 'hot') {
    return cpe.cpu >= 80 || cpe.mem >= 80;
  }
  if (preset === 'wan') {
    return cpe.wan === 'down';
  }
  return true;
}

export const acsSummary = {
  total: 1655,
  vendors: 4,
  online: 1454,
  onlinePct: 88,
  offline: 201,
  recent: 124,
  stale: 77,
  newMonth: 10,
  newWeek: 171,
  stations: 3156,
  fiber: {
    good: 1266,
    weak: 271,
    poor: 78,
    none: 40,
  },
  wan: {
    up: 1423,
    down: 31,
    unknown: 201,
  },
  cpu: {
    low: 1653,
    mid: 0,
    high: 1,
    none: 1,
  },
  mem: {
    low: 1425,
    mid: 182,
    high: 12,
    none: 36,
  },
  temp: {
    cool: 805,
    warm: 29,
    hot: 820,
    none: 1,
  },
};

export const modelBars = [
  { label: 'Realtek', value: 597 },
  { label: 'ONT', value: 540 },
  { label: 'CAMNEX', value: 380 },
  { label: 'ONT-2GE-R', value: 100 },
  { label: 'Other', value: 38 },
];

export const franchiseeRows = [
  { name: 'VIRAR', cpes: 420, online: 388, poorRx: 18 },
  { name: 'VASAI', cpes: 310, online: 286, poorRx: 22 },
  { name: 'Andheri', cpes: 265, online: 241, poorRx: 9 },
  { name: 'Thane', cpes: 198, online: 176, poorRx: 14 },
  { name: 'Vashi', cpes: 142, online: 129, poorRx: 7 },
];

export const firmwareRows = [
  { model: 'Realtek', version: 'V2.1.08-261009', count: 410 },
  { model: 'ONT', version: 'V3.4.1', count: 288 },
  { model: 'CAMNEX', version: 'V5R021C00', count: 196 },
  { model: 'ONT-2GE-R', version: 'V1.8.02', count: 74 },
];

export const newCpeDays = [
  { day: 'Wed 25', value: 18 },
  { day: 'Thu 26', value: 24 },
  { day: 'Fri 27', value: 31 },
  { day: 'Sat 28', value: 12 },
  { day: 'Sun 29', value: 9 },
  { day: 'Mon 30', value: 41 },
  { day: 'Tue 1', value: 36 },
];

export const attention = {
  poorFiber: [
    { user: 'andheri.rahul', model: 'SY-GPON-2010', rx: '-27.60 dBm' },
    { user: 'thane.pooja', model: 'V2802DAC', rx: '-29.10 dBm' },
    { user: 'virar.amit', model: 'EG8145V5', rx: '-32.00 dBm' },
    { user: 'vasai.neha', model: 'ONT-2GE-R', rx: '-28.40 dBm' },
  ],
  hot: [
    { user: 'thane.nisha', model: 'G-2425G-A', detail: 'CPU 86% · mem 81%' },
    { user: 'virar.ops', model: 'Realtek', detail: 'CPU 82% · mem 64%' },
    { user: 'andheri.lab', model: 'CAMNEX', detail: 'CPU 41% · mem 88%' },
  ],
  recentOffline: [
    { user: 'thane.pooja', when: '3 hours ago' },
    { user: 'vasai.kiran', when: '15 minutes ago' },
    { user: 'vashi.karan', when: '48 minutes ago' },
    { user: 'borivali.amit', when: '2 hours ago' },
  ],
};

export const presetLabel: Record<CpePreset, string> = {
  all: 'All',
  online: 'Online',
  recent: 'Offline < 24 h',
  stale: 'Offline > 24 h',
  weak: 'Weak RX',
  hot: 'CPU / memory',
  wan: 'WAN down',
};
