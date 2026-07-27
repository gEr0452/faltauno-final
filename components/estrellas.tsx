import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

type Props = {
  value: number;
  onChange?: (valor: number) => void;
  size?: number;
};

export default function Estrellas({ value, onChange, size = 22 }: Props) {
  return (
    <View style={styles.fila}>
      {[1, 2, 3, 4, 5].map((numero) => (
        <Pressable key={numero} style={styles.tocable} onPress={() => onChange?.(numero)} disabled={!onChange}>
          <Text style={[styles.estrella, { fontSize: size }]}>
            {numero <= value ? "★" : "☆"}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  fila: {
    flexDirection: "row",
    gap: 2,
  },
  tocable: {
    padding: 2,
  },
  estrella: {
    color: "#f5a623",
  },
});
