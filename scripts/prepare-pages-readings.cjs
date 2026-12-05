'use strict';
// Reconcile presentation artifacts after any fixture-scoped restoration.
// No canonical source, forecast, quote or model builder is invoked here.
const {build}=require('./build-reading-shared-data.cjs');
console.log(JSON.stringify(build()));
