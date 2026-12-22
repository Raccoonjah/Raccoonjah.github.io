import test from 'node:test';
import assert from 'node:assert/strict';
import { searchInventory } from '../src/entities/catalog/model/localSearch.js';
import { assortment } from '../src/entities/catalog/model/assortment.js';

const products = assortment('black-pipes').filter(p => p.id.startsWith('b')).sort((a, b) => a.id.localeCompare(b.id));

const rectangular = ['b01', 'b02', 'b03'];
for (const [query, expected] of [
  ['Труба профильная прямоугольная 40×20×2 мм ГОСТ 8645-68', rectangular],
  ['Труба профильная прямоугольная 40х20х2', rectangular],
  ['Труба профильная 40×20×2 мм ГОСТ 8645-68', rectangular],
  ['профильные трубы прямоугольного сечения 40 × 20 × 2', rectangular],
  ['40x20x2 09Г2С', ['b02']],
  ['40x20x2 Ст3сп', ['b01', 'b03']],
  ['труба 40×20×2 оцинкованная', ['b03']],
  ['квадратная 40×20×2', []],
  ['Труба профильная 40×20×2 ГОСТ 12345-00', []],
  ['труба 40', [...rectangular, 'b04']],
  ['квадратные трубы 40х40', ['b04']],
  ['прямоугольная 40х40', []],
  ['круглая Ø57х3,5мм', ['b05']],
  ['Ø 20', []],
  ['⌀40', []],
  ['40×20×2.5', []],
  ['40×20×2×6000', []],
  ['40×20×2 09Г2С оцинкованная', []],
  ['40×20×2 ГОСТ 8645-6', []],
]) {
  test(query, () => assert.deepEqual(searchInventory(products, query).map((p) => p.id), expected));
}
