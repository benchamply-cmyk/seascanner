import { getDatabase } from '@netlify/database';

let database;
export function getMarketplaceDatabase() {
  return database ||= getDatabase();
}
