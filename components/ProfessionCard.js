import React from 'react';
import { StyleSheet, Text, View, TouchableOpacity } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';

const ProfessionCard = ({ profession, onPress }) => {
  return (
    <TouchableOpacity 
      style={styles.professionCard} 
      onPress={onPress}
      activeOpacity={0.7}
    >
      <View 
        style={[
          styles.professionIconCircle, 
          { backgroundColor: profession.iconBgColor }
        ]}
      >
        <MaterialCommunityIcons 
          name={profession.iconName} 
          size={28} 
          color={profession.iconTextColor} 
        />
      </View>
      <Text style={styles.professionCardTitle}>{profession.name}</Text>
      <Text style={styles.professionCardDescription}>{profession.description}</Text>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  professionCard: {
    width: '48%',
    backgroundColor: '#FFFFFF',
    padding: 20,
    borderRadius: 12,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  professionIconCircle: {
    width: 50,
    height: 50,
    borderRadius: 25,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  professionCardTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#1F2937',
    marginBottom: 4,
  },
  professionCardDescription: {
    fontSize: 14,
    color: '#6B7280',
  },
});

export default ProfessionCard;