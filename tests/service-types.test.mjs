import assert from 'node:assert/strict';
import test from 'node:test';
import { availableServiceTypes, getServicesAtLocation, setSsdUrl } from '../lib/dist/index.js';

const records = [
    { id: 'one', services: [{ type: 'geopose' }, { type: 'content-discovery' }] },
    { id: 'two', services: [{ type: 'Message-Broker' }] },
    { id: 'empty', services: [] },
];

setSsdUrl('https://ssd.example.invalid');

function mockDiscovery(t) {
    t.mock.method(globalThis, 'fetch', async (url) => {
        assert.equal(url, 'https://ssd.example.invalid/XX/ssrs?h3Index=cell');
        return { ok: true, json: async () => records };
    });
}

test('named types preserve the list used by existing selectors', () => {
    const labels = ['GeoPose', 'Content-Discovery', 'P2P-Master', 'Message-Broker'];
    assert.deepEqual([...availableServiceTypes], labels);
    assert.deepEqual(Object.values(availableServiceTypes), labels);
    assert.deepEqual(
        [availableServiceTypes.GeoPose, availableServiceTypes.ContentDiscovery, availableServiceTypes.P2PMaster, availableServiceTypes.MessageBroker],
        labels,
    );
});

test('a single type filters services and skips records without a match', async (t) => {
    mockDiscovery(t);
    const result = await getServicesAtLocation('XX', 'cell', availableServiceTypes.GeoPose);
    assert.deepEqual(result, [{ id: 'one', services: [{ type: 'geopose' }] }]);
});

test('omitting the filter or passing an empty list returns all records', async (t) => {
    mockDiscovery(t);
    assert.deepEqual(await getServicesAtLocation('XX', 'cell'), records);
    assert.deepEqual(await getServicesAtLocation('XX', 'cell', []), records);
});

test('multiple types preserve response order without modifying the source', async (t) => {
    mockDiscovery(t);
    const before = structuredClone(records);
    const types = ['message-broker', availableServiceTypes.ContentDiscovery, 'CONTENT-DISCOVERY'];
    assert.deepEqual(await getServicesAtLocation('XX', 'cell', types), [
        { id: 'one', services: [{ type: 'content-discovery' }] },
        { id: 'two', services: [{ type: 'Message-Broker' }] },
    ]);
    assert.deepEqual(records, before);
    assert.deepEqual(await getServicesAtLocation('XX', 'cell', availableServiceTypes.P2PMaster), []);
});
