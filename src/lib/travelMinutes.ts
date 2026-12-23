import AsyncStorage from '@react-native-async-storage/async-storage';
import { parseTravelMinutes, TRAVEL_MINUTES_KEY, type TravelMinutes } from './tripTools';

export async function loadTravelMinutes(): Promise<TravelMinutes | null> {
  const stored = await AsyncStorage.getItem(TRAVEL_MINUTES_KEY);
  return parseTravelMinutes(stored);
}

export async function saveTravelMinutes(minutes: TravelMinutes): Promise<void> {
  if (parseTravelMinutes(minutes) === null) throw new RangeError('Outside supported travel times');
  // Never save a destination, participant, link, coordinates or active trip.
  await AsyncStorage.setItem(TRAVEL_MINUTES_KEY, String(minutes));
}
