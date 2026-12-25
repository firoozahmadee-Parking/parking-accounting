import * as Store from 'expo-secure-store';
export const getItemAsync = (...args) => Store.getItemAsync(...args);
export const setItemAsync = (...args) => Store.setItemAsync(...args);
export const deleteItemAsync = (...args) => Store.deleteItemAsync(...args);
