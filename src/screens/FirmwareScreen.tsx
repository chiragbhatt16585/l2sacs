import React, { useState } from 'react';
import { StyleSheet, Text } from 'react-native';
import { Screen } from '../components/Screen';
import { Button, Card, Field, Kv } from '../components/ui';
import { firmwareSeed, type FirmwareFile } from '../data/mock';
import { useAppState } from '../state';
import { colors } from '../theme';

export function FirmwareScreen() {
  const { toast } = useAppState();
  const [files, setFiles] = useState<FirmwareFile[]>(firmwareSeed);
  const [model, setModel] = useState('SY-GPON-2010-WADONT');
  const [version, setVersion] = useState('');
  const [notes, setNotes] = useState('');

  function upload() {
    if (!version.trim()) {
      toast('Product class and version are required');
      return;
    }
    setFiles(current => [
      {
        id: `fw-${Date.now()}`,
        model,
        productClass: model,
        version: version.trim(),
        manufacturer: 'Syrotech',
        notes: notes.trim() || 'Uploaded from the mockup',
        uploadedBy: 'noc.demo',
        date: 'Today',
      },
      ...current,
    ]);
    setVersion('');
    setNotes('');
    toast('Firmware file saved on this phone');
  }

  return (
    <Screen title="Firmware" subtitle="Router firmware files for upgrades">
      <Card>
        <Text style={styles.title}>Add a file</Text>
        <Field label="Product class" value={model} onChangeText={setModel} />
        <Field
          label="Firmware version"
          value={version}
          onChangeText={setVersion}
          placeholder="exactly as the router reports it"
        />
        <Field label="Notes" value={notes} onChangeText={setNotes} placeholder="what this version fixes" />
        <Button label="Upload" icon="firmware" onPress={upload} />
      </Card>
      {files.map(file => (
        <Card key={file.id}>
          <Text style={styles.title}>{file.version}</Text>
          <Kv label="Model" value={file.productClass} />
          <Kv label="Manufacturer" value={file.manufacturer} />
          <Kv label="Notes" value={file.notes} />
          <Kv label="Uploaded" value={`${file.date} · ${file.uploadedBy}`} />
        </Card>
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({
  title: { color: colors.text, fontWeight: '700', fontSize: 15, marginBottom: 8 },
});
