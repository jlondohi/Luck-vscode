import * as assert from 'node:assert/strict';
import * as path from 'node:path';
import { listDataSources } from '../../src/commands/dataSourceCommands';
import { FakeRunner } from '../fakeRunner';
import { createTestServices } from './testServices';

const executable = path.resolve('/opt/Luck');

describe('data sources', () => {
  it('lists what the command line returns', async () => {
    const runner = new FakeRunner({ stdout: 'LUCK_DEMO\tSQLite3\nVentas Bogotá\tSimulated\n' });
    const services = createTestServices(runner);
    try {
      assert.deepEqual(await listDataSources(executable, services), [
        { name: 'LUCK_DEMO', driver: 'SQLite3' },
        { name: 'Ventas Bogotá', driver: 'Simulated' }
      ]);
      assert.deepEqual(runner.invocations.map(({ args }) => args), [['--list-dsn']]);
    } finally {
      services.dispose();
    }
  });

  it('tells an empty list from one that cannot be read', async () => {
    const cases = [
      { runner: new FakeRunner({ stdout: 'No ODBC data source is defined (Windows).\n' }), expected: [] },
      { runner: new FakeRunner({ code: 3 }), expected: undefined },
      { runner: new FakeRunner(new Error('EACCES')), expected: undefined }
    ];
    for (const { runner, expected } of cases) {
      const services = createTestServices(runner);
      try {
        assert.deepEqual(await listDataSources(executable, services), expected);
      } finally {
        services.dispose();
      }
    }
  });

  it('keeps the selection of the workspace and announces the change', async () => {
    const services = createTestServices(new FakeRunner());
    try {
      let changes = 0;
      services.dataSource.onDidChange(() => {
        changes += 1;
      });
      assert.equal(services.dataSource.get(), undefined);
      await services.dataSource.set('LUCK_DEMO');
      assert.equal(services.dataSource.get(), 'LUCK_DEMO');
      assert.equal(changes, 1);
    } finally {
      services.dispose();
    }
  });
});
