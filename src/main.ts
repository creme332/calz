import { createApp } from './infrastructure/app.ts';
import { openDatabase } from './infrastructure/database.ts';
import { SqliteBookingStore } from './infrastructure/sqliteBookingStore.ts';

const port = Number(process.env.PORT ?? 3000);
const store = new SqliteBookingStore(openDatabase('calz.db'));

createApp(store).listen(port, (error) => {
  if (error) throw error;
  console.log(`calz is running at http://localhost:${port}`);
});
