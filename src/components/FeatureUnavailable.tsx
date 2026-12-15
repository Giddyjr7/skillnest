import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useRouter, type Href } from "expo-router";
import { AppIcon } from "./AppIcon";

export function FeatureUnavailable({
  title,
  message,
  destination = "/home",
  destinationLabel = "Back to workspace",
}: {
  title: string;
  message: string;
  destination?: Href;
  destinationLabel?: string;
}) {
  const router = useRouter();

  return (
    <View style={styles.screen}>
      <View style={styles.card}>
        <View style={styles.iconWrap}>
          <AppIcon name="time-outline" size={22} color="#EC1257" />
        </View>
        <Text style={styles.eyebrow}>COMING SOON</Text>
        <Text style={styles.title}>{title}</Text>
        <Text style={styles.message}>{message}</Text>
        <Pressable
          style={styles.button}
          onPress={() => router.replace(destination)}
        >
          <Text style={styles.buttonText}>{destinationLabel}</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#F6F7FB", justifyContent: "center", padding: 24 },
  card: { width: "100%", maxWidth: 560, alignSelf: "center", alignItems: "center", backgroundColor: "#FFFFFF", borderWidth: 1, borderStyle: "dashed", borderColor: "#D5D9E4", borderRadius: 14, padding: 36, gap: 12 },
  iconWrap: { width: 48, height: 48, borderRadius: 24, backgroundColor: "#FDE8EF", alignItems: "center", justifyContent: "center", marginBottom: 2 },
  eyebrow: { color: "#C10E48", fontFamily: "Inter_700Bold", fontSize: 10, letterSpacing: 0.8 },
  title: { color: "#10172A", fontSize: 20, fontFamily: "Manrope_800ExtraBold", textAlign: "center" },
  message: { color: "#5B6472", fontSize: 14, lineHeight: 21, textAlign: "center", maxWidth: 430 },
  button: { backgroundColor: "#EC1257", paddingHorizontal: 18, paddingVertical: 11, borderRadius: 10, marginTop: 6 },
  buttonText: { color: "#FFFFFF", fontFamily: "Inter_700Bold", fontSize: 13 },
});
