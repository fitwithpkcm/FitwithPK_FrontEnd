import test from "node:test";
import assert from "node:assert/strict";
import { clientMeasurements } from "../src/lib/clientMeasurements.ts";

test("intake takes precedence, with independent registration fallbacks",()=>{
  const result=clientMeasurements({OnBoardUserAttributes:{weight:"69.5",height:0},MainBodyAttributes:{weight:73,height:168}});
  assert.equal(result.weight,69.5);
  assert.equal(result.height,168);
});
test("legacy profiles and missing measurements",()=>{
  assert.equal(clientMeasurements({OnBoardUserAttributes:"bad",MainBodyAttributes:'{"weight":"71"}'}).weight,71);
  for(const weight of [0,null,"",-1,"NaN",Infinity]) {
    assert.equal(clientMeasurements({OnBoardUserAttributes:{weight}}).weight,undefined);
  }
});
