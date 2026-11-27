/// <reference types="node" />
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createLocalFinanceRepository } from '../features/finance/data/local-finance-repository';
import { categoryPickerOptions } from '../features/finance/components/category-picker-options';

test('category menus group children after parents even when source data puts children first', () => {
  const data = createLocalFinanceRepository().readSnapshot();
  const groceries = data.categories.find((item) => item.id === 'groceries')!;
  const food = data.categories.find((item) => item.id === 'dining')!;
  const transport = data.categories.find((item) => item.id === 'transport')!;
  const options = categoryPickerOptions(data, [groceries, food, transport]);
  assert.deepEqual(
    options.map((option) => [option.value, option.label, option.depth]),
    [
      ['dining', 'Food & drink', 0],
      ['groceries', 'Groceries', 1],
      ['transport', 'Transport', 0],
    ],
  );
  assert.equal(options[1]!.selectedLabel, 'Food & drink / Groceries');
  assert.equal(options[1]!.accessibilityLabel, 'Food & drink / Groceries');
  assert.equal(options[1]!.tone, food.color);
  assert.equal(options[1]!.icon, groceries.icon);
});

test('filtered category menus preserve allowed options and context without adding excluded parents', () => {
  const data = createLocalFinanceRepository().readSnapshot();
  const groceries = data.categories.find((item) => item.id === 'groceries')!;
  const options = categoryPickerOptions(data, [groceries]);
  assert.deepEqual(
    options.map((option) => [option.value, option.label, option.depth]),
    [['groceries', 'Food & drink / Groceries', 0]],
  );
  assert.deepEqual(categoryPickerOptions(data, []), []);
});
