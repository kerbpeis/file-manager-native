import React from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity } from 'react-native';
import { colors, typography } from '../../../constants/theme';

const FilterChips = ({ items, value, onChange }) => (
  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterChipRow}>
    {items.map((item) => (
      <TouchableOpacity key={item.key} style={[styles.filterChip, value === item.key && styles.filterChipActive]} onPress={() => onChange(item.key)}>
        <Text style={[styles.filterChipText, value === item.key && styles.filterChipTextActive]}>{item.label}</Text>
        {typeof item.count === 'number' && item.count > 0 && <Text style={[styles.filterChipCount, value === item.key && styles.filterChipCountActive]}>{item.count}</Text>}
      </TouchableOpacity>
    ))}
  </ScrollView>
);

const styles = StyleSheet.create({
  filterChipRow: { paddingHorizontal: 16, paddingTop: 5, paddingBottom: 12, gap: 7 },
  filterChip: { minHeight: 34, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', borderRadius: 7, backgroundColor: colors.surfaceMuted, borderWidth: 1, borderColor: colors.borderSoft },
  filterChipActive: { backgroundColor: colors.text, borderColor: colors.text },
  filterChipText: { fontSize: typography.fontSize.tiny, fontWeight: typography.fontWeight.extrabold, color: colors.textSecondary },
  filterChipTextActive: { color: colors.white },
  filterChipCount: { minWidth: 18, marginLeft: 5, paddingHorizontal: 2, paddingVertical: 1, borderRadius: 9, overflow: 'hidden', textAlign: 'center', fontSize: 9, fontWeight: typography.fontWeight.black, color: colors.textSecondary, backgroundColor: colors.surface },
  filterChipCountActive: { color: colors.text, backgroundColor: colors.surfaceMuted },
});

export default FilterChips;
