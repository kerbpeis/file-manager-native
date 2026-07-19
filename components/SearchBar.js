import React, { memo } from 'react';
import { StyleSheet, Text, View, TextInput } from 'react-native';
import { colors, typography, borderRadius, spacing } from '../constants/theme';

const SearchBar = ({ value, onChangeText, placeholder = '搜索' }) => {
  return (
    <View style={styles.searchContainer}>
      <Text style={styles.searchIcon}>🔍</Text>
      <TextInput
        style={styles.searchBar}
        placeholder={placeholder}
        placeholderTextColor={colors.subtext}
        value={value}
        onChangeText={onChangeText}
        autoCapitalize="none"
        autoCorrect={false}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.inputBackground,
    borderRadius: borderRadius.input,
    paddingHorizontal: spacing.medium,
    marginBottom: spacing.large,
    width: '100%',
  },
  searchIcon: {
    fontSize: typography.fontSize.subtitle,
    color: colors.subtext,
    marginRight: spacing.small,
  },
  searchBar: {
    flex: 1,
    paddingVertical: spacing.small,
    fontSize: typography.fontSize.body,
    color: colors.text,
  },
});

export default memo(SearchBar);