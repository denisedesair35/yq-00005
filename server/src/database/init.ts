import fs from 'fs';
import path from 'path';
import { createTables, clearTables } from './schema';
import { seedMockData } from './seed';
import { closeDb, getDbPath } from './connection';

const DATA_DIR = path.join(__dirname, '..', '..', 'data');
const DB_PATH = getDbPath();
const FLAG_PATH = path.join(DATA_DIR, '.initialized');

export function isDatabaseInitialized(): boolean {
  return fs.existsSync(FLAG_PATH);
}

export function markDatabaseInitialized(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  fs.writeFileSync(FLAG_PATH, new Date().toISOString());
}

export function initializeDatabase(force = false): {
  categoryCount: number;
  productCount: number;
  orderCount: number;
  orderItemCount: number;
  inventoryCount: number;
} {
  if (force && fs.existsSync(DB_PATH)) {
    closeDb();
    try {
      fs.unlinkSync(DB_PATH);
      const wal = DB_PATH + '-wal';
      const shm = DB_PATH + '-shm';
      if (fs.existsSync(wal)) fs.unlinkSync(wal);
      if (fs.existsSync(shm)) fs.unlinkSync(shm);
      if (fs.existsSync(FLAG_PATH)) fs.unlinkSync(FLAG_PATH);
    } catch (e) {
      console.warn('删除旧数据库失败:', e);
    }
  }

  createTables();
  clearTables();
  const stats = seedMockData();
  markDatabaseInitialized();

  console.log('========================================');
  console.log('  数据库初始化完成！');
  console.log(`  类目:     ${stats.categoryCount} 个`);
  console.log(`  商品:     ${stats.productCount} 个`);
  console.log(`  订单:     ${stats.orderCount} 个`);
  console.log(`  订单明细: ${stats.orderItemCount} 条`);
  console.log(`  库存:     ${stats.inventoryCount} 条`);
  console.log(`  数据库:   ${DB_PATH}`);
  console.log('========================================');

  return stats;
}

if (require.main === module) {
  const force = process.argv.includes('--force') || process.argv.includes('-f');
  initializeDatabase(force);
  closeDb();
}
