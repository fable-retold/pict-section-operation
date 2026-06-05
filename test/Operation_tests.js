/**
 * Pict-Section-Operation — Test Suite
 *
 * Mocha TDD style. Mirrors the pict-view test layout (browser-env +
 * chai + tdd suite/test). The data-mapper isn't running during these
 * tests; integration coverage against a live REST surface is a
 * separate harness (Phase 1A.verify in the plan).
 */
'use strict';

// browser-env shim — the section reaches for `document`, `localStorage`,
// and `fetch` at construction. The `url` option is critical: jsdom's
// localStorage refuses access on opaque origins (the default), so we
// pin a real http origin for the test environment.
require('browser-env')([], { url: 'http://localhost/' });

const Chai = require('chai');
const Expect = Chai.expect;

const libPict = require('pict');
const libPictSectionOperation = require('../source/Pict-Section-Operation.js');
const libAPIProvider = require('../source/providers/PictProvider-Operation-API.js');

function _newPict()
{
	// Quiet logging keeps the test reporter clean.
	let tmpPict = new libPict({ Product: 'Pict-Section-Operation-Test', LogStreams: [{ streamtype: 'console', level: 'fatal' }] });
	new libPict.EnvironmentLog(tmpPict);
	return tmpPict;
}

function _addSection(pPict, pOptions)
{
	let tmpConfig = Object.assign({}, libPictSectionOperation.default_configuration, pOptions || {});
	return pPict.addView('Pict-Section-Operation', tmpConfig, libPictSectionOperation);
}

suite('Pict-Section-Operation', function ()
{
	suite('Module surface', function ()
	{
		test('exports the section class as the default export', function ()
		{
			Expect(libPictSectionOperation).to.be.a('function');
		});

		test('exposes default_configuration with Templates + Renderables', function ()
		{
			let tmpConfig = libPictSectionOperation.default_configuration;
			Expect(tmpConfig).to.be.an('object');
			Expect(tmpConfig.Templates).to.be.an('array').that.is.not.empty;
			Expect(tmpConfig.Renderables).to.be.an('array').that.is.not.empty;
			Expect(tmpConfig.ViewIdentifier).to.equal('Pict-Section-Operation');
		});

		test('Templates include the canonical hashes the section depends on', function ()
		{
			let tmpHashes = libPictSectionOperation.default_configuration.Templates.map((t) => t.Hash);
			let tmpExpected =
			[
				'Pict-Section-Operation-Shell',
				'Pict-Section-Operation-Toolbar',
				'Pict-Section-Operation-List',
				'Pict-Section-Operation-ListBody',
				'Pict-Section-Operation-Tab',
				'Pict-Section-Operation-ListRow',
				'Pict-Section-Operation-RunResult',
				'Pict-Section-Operation-Editor'
			];
			for (let i = 0; i < tmpExpected.length; i++)
			{
				Expect(tmpHashes).to.include(tmpExpected[i]);
			}
		});

		test('exposes the API provider, KNOWN_TYPES, DEFAULT_CONF_BY_TYPE, and TYPE_HELP', function ()
		{
			Expect(libPictSectionOperation.APIProvider).to.equal(libAPIProvider);
			Expect(libPictSectionOperation.KNOWN_TYPES).to.deep.equal(['Extraction', 'Aggregation', 'Histogram', 'Intersection']);
			Expect(libPictSectionOperation.DEFAULT_CONF_BY_TYPE.Aggregation).to.have.property('GroupBy');
			Expect(libPictSectionOperation.TYPE_HELP.Histogram).to.be.a('string');
		});
	});

	suite('Section instantiation', function ()
	{
		test('addView() succeeds and the section seeds AppData.Operation', function ()
		{
			let tmpPict = _newPict();
			let tmpView = _addSection(tmpPict);
			Expect(tmpView).to.be.an('object');
			Expect(tmpPict.AppData.Operation).to.be.an('object');
			Expect(tmpPict.AppData.Operation.View).to.equal('list');
			Expect(tmpPict.AppData.Operation.Mode).to.equal('manage');
			Expect(tmpPict.AppData.Operation.Operations).to.deep.equal([]);
			Expect(tmpPict.AppData.Operation.RunResults).to.deep.equal({});
		});

		test('Mode option propagates to AppData', function ()
		{
			let tmpPict = _newPict();
			_addSection(tmpPict, { Mode: 'list-only' });
			Expect(tmpPict.AppData.Operation.Mode).to.equal('list-only');
		});

		test('CSS is registered on the CSSMap with the expected hash', function ()
		{
			let tmpPict = _newPict();
			_addSection(tmpPict);
			let tmpCSS = tmpPict.CSSMap.inlineCSSMap['Pict-Section-Operation-CSS'];
			Expect(tmpCSS).to.be.an('object');
			Expect(tmpCSS.Content).to.be.a('string').that.has.length.greaterThan(100);
		});
	});

	suite('Slot population (via _populateSlots) — drives template rendering', function ()
	{
		let _Pict, _View;

		setup(function ()
		{
			_Pict = _newPict();
			_View = _addSection(_Pict);
		});

		test('list view + ready state populates ListBodySlot, suppresses EditSlot', function ()
		{
			_Pict.AppData.Operation.View = 'list';
			_Pict.AppData.Operation.LoadState = 'ready';
			_Pict.AppData.Operation.Operations =
			[
				{ IDOperationConfig: 1, Hash: 'op-1', Name: 'First', OperationType: 'Extraction',
					SourceBeaconName: 's', SourceEntity: 'src', TargetBeaconName: 't', TargetTable: 'tgt' },
				{ IDOperationConfig: 2, Hash: 'op-2', Name: 'Second', OperationType: 'Aggregation',
					SourceBeaconName: 's', SourceEntity: 'src', TargetBeaconName: 't', TargetTable: 'tgt' }
			];

			_View._populateSlots();

			Expect(_Pict.AppData.Operation.ListSlot).to.have.length(1);
			Expect(_Pict.AppData.Operation.EditSlot).to.have.length(0);
			Expect(_Pict.AppData.Operation.ListBodySlot).to.have.length(1);
			Expect(_Pict.AppData.Operation.LoadingSlot).to.have.length(0);
			Expect(_Pict.AppData.Operation.LoadErrorSlot).to.have.length(0);
			Expect(_Pict.AppData.Operation.EmptySlot).to.have.length(0);
			Expect(_Pict.AppData.Operation.FilteredOperations).to.have.length(2);
			Expect(_Pict.AppData.Operation.FilteredEmptySlot).to.have.length(0);
		});

		test('tab filtering reduces FilteredOperations to only the active type', function ()
		{
			_Pict.AppData.Operation.View = 'list';
			_Pict.AppData.Operation.LoadState = 'ready';
			_Pict.AppData.Operation.CurrentTab = 'Aggregation';
			_Pict.AppData.Operation.Operations =
			[
				{ IDOperationConfig: 1, Hash: 'a', OperationType: 'Extraction' },
				{ IDOperationConfig: 2, Hash: 'b', OperationType: 'Aggregation' },
				{ IDOperationConfig: 3, Hash: 'c', OperationType: 'Aggregation' }
			];
			_View._populateSlots();

			Expect(_Pict.AppData.Operation.FilteredOperations).to.have.length(2);
			Expect(_Pict.AppData.Operation.FilteredOperations.map((r) => r.IDOperationConfig)).to.deep.equal([2, 3]);

			let tmpAllTab   = _Pict.AppData.Operation.Tabs.find((t) => t.Key === 'All');
			let tmpAggTab   = _Pict.AppData.Operation.Tabs.find((t) => t.Key === 'Aggregation');
			let tmpExtTab   = _Pict.AppData.Operation.Tabs.find((t) => t.Key === 'Extraction');
			Expect(tmpAllTab.Count).to.equal(3);
			Expect(tmpAggTab.Count).to.equal(2);
			Expect(tmpAggTab.ActiveClass).to.equal('active');
			Expect(tmpExtTab.ActiveClass).to.equal('inactive');
		});

		test('per-row decoration sets NameOrUnnamed, OperationTypeLower, ScopeBadgeSlot, ActionsSlot', function ()
		{
			_Pict.AppData.Operation.View = 'list';
			_Pict.AppData.Operation.LoadState = 'ready';
			_Pict.AppData.Operation.Operations =
			[
				{ IDOperationConfig: 1, Hash: 'op-named',   Name: 'Has a name', OperationType: 'Histogram',
					Scope: 'sales', SourceBeaconName: 'sb', SourceEntity: 'se', TargetBeaconName: 'tb', TargetTable: 'tt' },
				{ IDOperationConfig: 2, Hash: 'op-unnamed', Name: '',           OperationType: 'Intersection',
					Scope: '',      SourceBeaconName: 'sb', SourceEntity: 'se', TargetBeaconName: 'tb', TargetTable: 'tt' }
			];
			_View._populateSlots();
			let tmpRows = _Pict.AppData.Operation.FilteredOperations;
			Expect(tmpRows[0].NameOrUnnamed).to.equal('Has a name');
			Expect(tmpRows[0].OperationTypeLower).to.equal('histogram');
			Expect(tmpRows[0].ScopeBadgeSlot).to.have.length(1);
			Expect(tmpRows[0].ScopeBadgeSlot[0].Scope).to.equal('sales');
			Expect(tmpRows[0].SourceLabel).to.equal('sb/se');
			Expect(tmpRows[0].TargetLabel).to.equal('tb/tt');
			Expect(tmpRows[0].ActionsSlot).to.have.length(3);
			Expect(tmpRows[0].ActionsSlot.map((a) => a.Method)).to.deep.equal(['runOperation', 'openEditor', 'deleteOperation']);
			Expect(tmpRows[1].NameOrUnnamed).to.equal('(unnamed)');
			Expect(tmpRows[1].ScopeBadgeSlot).to.have.length(0);
		});

		test('Mode=list-only suppresses ActionsSlot on each row + NewButtonSlot', function ()
		{
			let tmpPict = _newPict();
			let tmpView = _addSection(tmpPict, { Mode: 'list-only' });
			tmpPict.AppData.Operation.View = 'list';
			tmpPict.AppData.Operation.LoadState = 'ready';
			tmpPict.AppData.Operation.Operations = [{ IDOperationConfig: 1, Hash: 'a', OperationType: 'Extraction' }];
			tmpView._populateSlots();
			Expect(tmpPict.AppData.Operation.NewButtonSlot).to.have.length(0);
			Expect(tmpPict.AppData.Operation.FilteredOperations[0].ActionsSlot).to.have.length(0);
		});

		test('error state populates LoadErrorSlot only', function ()
		{
			_Pict.AppData.Operation.View = 'list';
			_Pict.AppData.Operation.LoadState = 'error';
			_Pict.AppData.Operation.LoadErrorMessage = 'boom';
			_View._populateSlots();
			Expect(_Pict.AppData.Operation.LoadErrorSlot).to.have.length(1);
			Expect(_Pict.AppData.Operation.LoadErrorSlot[0].Message).to.equal('boom');
			Expect(_Pict.AppData.Operation.ListBodySlot).to.have.length(0);
			Expect(_Pict.AppData.Operation.LoadingSlot).to.have.length(0);
		});

		test('empty state shows EmptySlot with the configured message', function ()
		{
			_Pict.AppData.Operation.View = 'list';
			_Pict.AppData.Operation.LoadState = 'empty';
			_Pict.AppData.Operation.EmptyMessage = 'nothing here';
			_View._populateSlots();
			Expect(_Pict.AppData.Operation.EmptySlot).to.have.length(1);
			Expect(_Pict.AppData.Operation.EmptySlot[0].Message).to.equal('nothing here');
		});

		test('edit view populates EditSlot with the editor record + suppresses list slots', function ()
		{
			_Pict.AppData.Operation.View = 'edit';
			_Pict.AppData.Operation.Editing =
				{
					Hash: 'h', Name: 'n', OperationType: 'Aggregation',
					SourceBeaconName: 'sb', OperationConfiguration: '{}'
				};
			_View._populateSlots();
			Expect(_Pict.AppData.Operation.ListSlot).to.have.length(0);
			Expect(_Pict.AppData.Operation.EditSlot).to.have.length(1);
			let tmpEditor = _Pict.AppData.Operation.EditSlot[0];
			Expect(tmpEditor.HeaderTitle).to.equal('New operation');     // no IDOperationConfig → new
			Expect(tmpEditor.SaveButtonLabel).to.equal('Create operation');
			Expect(tmpEditor.HashDisabledAttr).to.equal('');
			Expect(tmpEditor.OperationType).to.equal('Aggregation');
			Expect(tmpEditor.TypeOptions).to.have.length(4);
			let tmpAggOpt = tmpEditor.TypeOptions.find((o) => o.Value === 'Aggregation');
			Expect(tmpAggOpt.SelectedAttr).to.equal('selected');
			Expect(tmpEditor.SourceFields).to.have.length(3);
			Expect(tmpEditor.SourceFields[0].Field).to.equal('SourceBeaconName');
			Expect(tmpEditor.SourceFields[0].Value).to.equal('sb');
			Expect(tmpEditor.ErrorSlot).to.have.length(0);
		});

		test('edit view with EditorError populates ErrorSlot', function ()
		{
			_Pict.AppData.Operation.View = 'edit';
			_Pict.AppData.Operation.Editing = { Hash: 'h', OperationConfiguration: '{}' };
			_Pict.AppData.Operation.EditorError = 'bad json';
			_View._populateSlots();
			let tmpEditor = _Pict.AppData.Operation.EditSlot[0];
			Expect(tmpEditor.ErrorSlot).to.have.length(1);
			Expect(tmpEditor.ErrorSlot[0].Message).to.equal('bad json');
		});

		test('toolbar BackLinkSlot populated only outside list view', function ()
		{
			_Pict.AppData.Operation.View = 'list';
			_View._populateSlots();
			Expect(_Pict.AppData.Operation.BackLinkSlot).to.have.length(0);

			_Pict.AppData.Operation.View = 'edit';
			_Pict.AppData.Operation.Editing = { Hash: 'h', OperationConfiguration: '{}' };
			_View._populateSlots();
			Expect(_Pict.AppData.Operation.BackLinkSlot).to.have.length(1);
		});

		test('per-row run-result slot populated when a result exists for that row', function ()
		{
			_Pict.AppData.Operation.View = 'list';
			_Pict.AppData.Operation.LoadState = 'ready';
			_Pict.AppData.Operation.Operations = [{ IDOperationConfig: 7, Hash: 'op-7', OperationType: 'Extraction' }];
			_Pict.AppData.Operation.RunResults =
				{
					'7': { Status: 'Success', RowsRead: 100, RowsWritten: 100, ElapsedMs: 42, Hash: 'op-7' }
				};
			_View._populateSlots();

			let tmpRow = _Pict.AppData.Operation.FilteredOperations[0];
			Expect(tmpRow.ResultSlot).to.have.length(1);
			let tmpResult = tmpRow.ResultSlot[0];
			Expect(tmpResult.StatusClass).to.equal('pso-run-success');
			Expect(tmpResult.Title).to.contain('op-7');
			let tmpStatLabels = tmpResult.Stats.map((s) => s.Label);
			Expect(tmpStatLabels).to.include('RowsRead');
			Expect(tmpStatLabels).to.include('RowsWritten');
			Expect(tmpStatLabels).to.include('ElapsedMs');
			Expect(tmpResult.ErrorSlot).to.have.length(0);
		});

		test('per-row run-result error path puts the message into ErrorSlot', function ()
		{
			_Pict.AppData.Operation.View = 'list';
			_Pict.AppData.Operation.LoadState = 'ready';
			_Pict.AppData.Operation.Operations = [{ IDOperationConfig: 9, Hash: 'op-9', OperationType: 'Extraction' }];
			_Pict.AppData.Operation.RunResults =
				{
					'9': { Status: 'Error', Error: 'connection refused', Hash: 'op-9' }
				};
			_View._populateSlots();
			let tmpResult = _Pict.AppData.Operation.FilteredOperations[0].ResultSlot[0];
			Expect(tmpResult.StatusClass).to.equal('pso-run-error');
			Expect(tmpResult.ErrorSlot).to.have.length(1);
			Expect(tmpResult.ErrorSlot[0].Message).to.equal('connection refused');
		});
	});

	suite('Public API behavior (state mutations)', function ()
	{
		test('selectTab updates CurrentTab', function ()
		{
			let tmpPict = _newPict();
			let tmpView = _addSection(tmpPict);
			tmpView.selectTab('Aggregation');
			Expect(tmpPict.AppData.Operation.CurrentTab).to.equal('Aggregation');
		});

		test('setEditingField updates the editor without triggering render side-effects', function ()
		{
			let tmpPict = _newPict();
			let tmpView = _addSection(tmpPict);
			tmpPict.AppData.Operation.Editing = { Hash: 'a' };
			tmpView.setEditingField('Name', 'Display name');
			Expect(tmpPict.AppData.Operation.Editing.Name).to.equal('Display name');
		});

		test('setEditingField is a no-op when no record is being edited', function ()
		{
			let tmpPict = _newPict();
			let tmpView = _addSection(tmpPict);
			tmpPict.AppData.Operation.Editing = null;
			// Should not throw.
			tmpView.setEditingField('Name', 'whatever');
			Expect(tmpPict.AppData.Operation.Editing).to.equal(null);
		});

		test('onTypeChange swaps OperationType + reseeds OperationConfiguration when textarea matches a known scaffold', function ()
		{
			let tmpPict = _newPict();
			let tmpView = _addSection(tmpPict);
			let tmpExtractionScaffold = JSON.stringify(libPictSectionOperation.DEFAULT_CONF_BY_TYPE.Extraction, null, 2);
			tmpPict.AppData.Operation.Editing =
				{
					Hash: 'h',
					OperationType: 'Extraction',
					OperationConfiguration: tmpExtractionScaffold
				};
			tmpView.onTypeChange('Aggregation');
			Expect(tmpPict.AppData.Operation.Editing.OperationType).to.equal('Aggregation');
			let tmpExpected = JSON.stringify(libPictSectionOperation.DEFAULT_CONF_BY_TYPE.Aggregation, null, 2);
			Expect(tmpPict.AppData.Operation.Editing.OperationConfiguration).to.equal(tmpExpected);
		});

		test('onTypeChange preserves a custom OperationConfiguration when not a known scaffold', function ()
		{
			let tmpPict = _newPict();
			let tmpView = _addSection(tmpPict);
			let tmpCustom = JSON.stringify({ Customized: true }, null, 2);
			tmpPict.AppData.Operation.Editing =
				{
					Hash: 'h',
					OperationType: 'Extraction',
					OperationConfiguration: tmpCustom
				};
			tmpView.onTypeChange('Aggregation');
			Expect(tmpPict.AppData.Operation.Editing.OperationType).to.equal('Aggregation');
			Expect(tmpPict.AppData.Operation.Editing.OperationConfiguration).to.equal(tmpCustom);
		});
	});
});

suite('Pict-Section-Operation API Provider', function ()
{
	test('listOperations issues GET /operations with scope query when scope is set', function (fDone)
	{
		let tmpProvider = new libAPIProvider({ APIBaseUrl: '/mapper', Scope: 'sales' });
		// Stub fetch to capture the URL and method.
		global.fetch = function (pUrl, pOpts)
		{
			Expect(pUrl).to.equal('/mapper/operations?scope=sales');
			Expect(pOpts.method).to.equal('GET');
			return Promise.resolve({
				ok: true,
				headers: { get: () => 'application/json' },
				json: () => Promise.resolve({ Count: 0, Operations: [] })
			});
		};
		tmpProvider.listOperations().then((pData) =>
		{
			Expect(pData.Operations).to.deep.equal([]);
			fDone();
		}).catch(fDone);
	});

	test('listOperations issues GET /operations without scope query when scope is empty', function (fDone)
	{
		let tmpProvider = new libAPIProvider({ APIBaseUrl: '/mapper', Scope: '' });
		global.fetch = function (pUrl)
		{
			Expect(pUrl).to.equal('/mapper/operations');
			return Promise.resolve({ ok: true, headers: { get: () => 'application/json' }, json: () => Promise.resolve({ Operations: [] }) });
		};
		tmpProvider.listOperations().then(() => fDone()).catch(fDone);
	});

	test('runOperation hits /uv/run-operation/:id (the actual server route)', function (fDone)
	{
		// This is the bug fix: previous implementation called /operation/:id/run.
		let tmpProvider = new libAPIProvider({ APIBaseUrl: '/mapper', Scope: '' });
		global.fetch = function (pUrl, pOpts)
		{
			Expect(pUrl).to.equal('/mapper/uv/run-operation/42');
			Expect(pOpts.method).to.equal('POST');
			return Promise.resolve({ ok: true, headers: { get: () => 'application/json' }, json: () => Promise.resolve({ Status: 'Success', RowsRead: 0 }) });
		};
		tmpProvider.runOperation(42).then(() => fDone()).catch(fDone);
	});

	test('saveOperation POSTs /operations for new records (no IDOperationConfig)', function (fDone)
	{
		let tmpProvider = new libAPIProvider({ APIBaseUrl: '/mapper', Scope: '' });
		global.fetch = function (pUrl, pOpts)
		{
			Expect(pUrl).to.equal('/mapper/operations');
			Expect(pOpts.method).to.equal('POST');
			Expect(pOpts.headers['Content-Type']).to.equal('application/json');
			let tmpBody = JSON.parse(pOpts.body);
			Expect(tmpBody.Hash).to.equal('new-op');
			return Promise.resolve({ ok: true, headers: { get: () => 'application/json' }, json: () => Promise.resolve({ Success: true }) });
		};
		tmpProvider.saveOperation({ Hash: 'new-op' }).then(() => fDone()).catch(fDone);
	});

	test('saveOperation PUTs /operation/:id when IDOperationConfig is present + strips ID from body', function (fDone)
	{
		let tmpProvider = new libAPIProvider({ APIBaseUrl: '/mapper', Scope: '' });
		global.fetch = function (pUrl, pOpts)
		{
			Expect(pUrl).to.equal('/mapper/operation/17');
			Expect(pOpts.method).to.equal('PUT');
			let tmpBody = JSON.parse(pOpts.body);
			Expect(tmpBody.Hash).to.equal('op-17');
			Expect(tmpBody).to.not.have.property('IDOperationConfig');
			return Promise.resolve({ ok: true, headers: { get: () => 'application/json' }, json: () => Promise.resolve({ Success: true }) });
		};
		tmpProvider.saveOperation({ IDOperationConfig: 17, Hash: 'op-17' }).then(() => fDone()).catch(fDone);
	});

	test('Bearer token injected on POST/PUT/DELETE when WriteToken is configured, NOT on GET', function (fDone)
	{
		let tmpProvider = new libAPIProvider({ APIBaseUrl: '/mapper', Scope: '', WriteToken: 'super-secret' });
		let tmpCalls = [];
		global.fetch = function (pUrl, pOpts)
		{
			tmpCalls.push({ url: pUrl, method: pOpts.method, auth: pOpts.headers && pOpts.headers['Authorization'] });
			return Promise.resolve({ ok: true, headers: { get: () => 'application/json' }, json: () => Promise.resolve({}) });
		};
		Promise.all([
			tmpProvider.listOperations(),
			tmpProvider.saveOperation({ Hash: 'x' }),
			tmpProvider.deleteOperation(1),
			tmpProvider.runOperation(1)
		]).then(() =>
		{
			let tmpGet  = tmpCalls.find((c) => c.method === 'GET');
			let tmpPost = tmpCalls.find((c) => c.method === 'POST' && c.url.indexOf('/operations') >= 0);
			let tmpDel  = tmpCalls.find((c) => c.method === 'DELETE');
			let tmpRun  = tmpCalls.find((c) => c.url.indexOf('/uv/run-operation/') >= 0);
			Expect(tmpGet.auth).to.equal(undefined, 'GET must not carry Authorization');
			Expect(tmpPost.auth).to.equal('Bearer super-secret', 'POST must carry the bearer token');
			Expect(tmpDel.auth).to.equal('Bearer super-secret', 'DELETE must carry the bearer token');
			Expect(tmpRun.auth).to.equal('Bearer super-secret', 'POST run must carry the bearer token');
			fDone();
		}).catch(fDone);
	});

	test('peekTable POSTs /dashboard/panel-data with the expected body shape', function (fDone)
	{
		let tmpProvider = new libAPIProvider({ APIBaseUrl: '/mapper', Scope: '' });
		global.fetch = function (pUrl, pOpts)
		{
			Expect(pUrl).to.equal('/mapper/dashboard/panel-data');
			Expect(pOpts.method).to.equal('POST');
			let tmpBody = JSON.parse(pOpts.body);
			Expect(tmpBody).to.deep.equal({ BeaconName: 'lake', ConnectionName: 'main', Endpoint: 'Foo', PageSize: 5, Page: 0 });
			return Promise.resolve({ ok: true, headers: { get: () => 'application/json' }, json: () => Promise.resolve({ Rows: [] }) });
		};
		tmpProvider.peekTable('lake', 'main', 'Foo').then(() => fDone()).catch(fDone);
	});

	test('scope round-trips through localStorage', function ()
	{
		let tmpProvider = new libAPIProvider({ APIBaseUrl: '/mapper' });
		// Constructor scope override defaults to null when not passed —
		// reads fall through to localStorage.
		tmpProvider.setScope('eu-west');
		Expect(tmpProvider.getScope()).to.equal('eu-west');
		tmpProvider.setScope('');     // empty clears the stored scope
		Expect(tmpProvider.getScope()).to.equal('');
	});

	test('error responses surface as rejected promises with the body text as the message', function (fDone)
	{
		let tmpProvider = new libAPIProvider({ APIBaseUrl: '/mapper', Scope: '' });
		global.fetch = function ()
		{
			return Promise.resolve({
				ok: false,
				status: 500,
				headers: { get: () => 'text/plain' },
				text: () => Promise.resolve('boom')
			});
		};
		tmpProvider.listOperations().then(
			() => fDone(new Error('expected rejection')),
			(pErr) =>
			{
				Expect(pErr.message).to.equal('boom');
				fDone();
			});
	});
});
