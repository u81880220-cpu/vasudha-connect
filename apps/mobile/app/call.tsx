import { StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

// Diagnostic screen: deliberately contains no WebRTC imports or native calls.
// If this build starts, the previous startup crash is likely related to the
// WebRTC native integration rather than the ordinary KAMPRO app shell.
export default function VoiceCallDiagnostic() {
  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.body}>
        <Text style={styles.title}>KAMPRO diagnostic build</Text>
        <Text style={styles.message}>
          The voice-call module is temporarily disabled for this startup test.
        </Text>
        <Text style={styles.note}>
          This test does not place calls or change your account data.
        </Text>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: "#10233F" },
  body: { flex: 1, justifyContent: "center", alignItems: "center", padding: 28 },
  title: { color: "#fff", fontSize: 23, fontWeight: "800", textAlign: "center" },
  message: { color: "#fff", fontSize: 16, lineHeight: 24, textAlign: "center", marginTop: 18 },
  note: { color: "#C5D4E8", fontSize: 13, textAlign: "center", marginTop: 18 }
});
