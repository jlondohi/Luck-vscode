import * as assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import * as path from 'node:path';

const workflows = path.resolve(__dirname, '..', '..', '..', '.github', 'workflows');

describe('publication in the Marketplace', () => {
  const text = readFileSync(path.join(workflows, 'publish.yml'), 'utf8').replaceAll('\r\n', '\n');
  const publishJob = text.slice(text.indexOf('\n  publish:\n'));

  it('starts only by hand', () => {
    const triggers = /^on:\n((?: .*\n)+)/m.exec(text)?.[1] ?? '';
    assert.deepEqual([...triggers.matchAll(/^ {2}(\w+):/gm)].map((match) => match[1]), ['workflow_dispatch']);
  });

  it('uploads only in the job that waits for the developer', () => {
    assert.match(publishJob, /^ {4}environment: marketplace$/m);
    assert.match(publishJob, /^ {4}needs: check$/m);
    assert.equal(text.split('vsce publish').length, 2);
    assert.ok(publishJob.includes('vsce publish --oidc --packagePath'));
  });

  it('gives the permission to publish to no other job, and uses no stored credential', () => {
    const all = readdirSync(workflows).map((name) => readFileSync(path.join(workflows, name), 'utf8')).join('\n');
    assert.equal(all.split('id-token').length, 2);
    assert.match(publishJob, /^ {6}id-token: write$/m);
    assert.doesNotMatch(all, /secrets\.|VSCE_PAT|write-all/);
  });

  it('pins every action to a commit', () => {
    const actions = [...text.matchAll(/uses: (\S+)/g)].map((match) => match[1] ?? '');
    assert.ok(actions.length > 0);
    for (const action of actions) {
      assert.match(action, /^actions\/[\w-]+@[0-9a-f]{40}$/);
    }
  });
});
