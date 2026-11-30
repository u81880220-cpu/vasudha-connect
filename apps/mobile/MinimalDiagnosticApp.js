import React from "react";
import { StatusBar, StyleSheet, Text, View } from "react-native";
export default function MinimalDiagnosticApp() {
  return <View style={styles.root}>
    <StatusBar barStyle="dark-content" />
    <Text style={styles.title}>KAMPRO Android diagnostic</Text>
    <Text style={styles.subtitle}>Minimal app shell is running.</Text>
    <Text style={styles.note}>No login, database, maps, payments, notifications or voice calling are loaded in this test.</Text>
  </View>;
}
const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#F7F8FA", alignItems: "center", justifyContent: "center", padding: 28 },
  title: { color: "#10233F", fontSize: 23, fontWeight: "800", textAlign: "center" },
  subtitle: { color: "#10233F", fontSize: 17, marginTop: 18, textAlign: "center" },
  note: { color: "#64748B", fontSize: 13, lineHeight: 20, marginTop: 18, textAlign: "center" }
});
