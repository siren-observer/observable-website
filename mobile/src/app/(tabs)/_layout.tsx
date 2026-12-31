import { NativeTabs } from 'expo-router/native-tabs';
import { useStore } from '../../lib/store';
import { C } from '../../ui/kit';

export default function Tabs() {
  const [now, incidents, settings] = useStore().w.tabs;
  return <NativeTabs tintColor={C.acc} backgroundColor={C.panel} iconColor={{ default: C.mut, selected: C.acc }} labelStyle={{ default: { color: C.mut }, selected: { color: C.acc } }} indicatorColor={C.raised}>
    <NativeTabs.Trigger name="index"><NativeTabs.Trigger.Icon sf="dot.radiowaves.left.and.right" md="sensors" /><NativeTabs.Trigger.Label>{now}</NativeTabs.Trigger.Label></NativeTabs.Trigger>
    <NativeTabs.Trigger name="incidents"><NativeTabs.Trigger.Icon sf="list.bullet.rectangle" md="list_alt" /><NativeTabs.Trigger.Label>{incidents}</NativeTabs.Trigger.Label></NativeTabs.Trigger>
    <NativeTabs.Trigger name="settings"><NativeTabs.Trigger.Icon sf="gearshape" md="settings" /><NativeTabs.Trigger.Label>{settings}</NativeTabs.Trigger.Label></NativeTabs.Trigger>
  </NativeTabs>;
}
