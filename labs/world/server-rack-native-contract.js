// Separate authored rack restoration contract. This actor is NOT an effect
// in frozen c75: its LEDs were baked into the table plate. Do not inject a
// fake slot or layer a second animated rack over those baked pixels.
export const SERVER_RACK_SEPARATE=Object.freeze({
 sourceCommit:"465a3e0416a4e32a55339a77a1b290f27d6ffcc1",
 authorBlob:"8129c5ca7bff6a0fc8750844b2cd2205aa58efff",
 radialLightBlob:"208198b090880126eabc3a7875cc0265cf3a9c33",
 portableActorBlob:"0a1505bf2403c4973ee1c96c4a504201a162ddf2",
 offlineAuthorBlob:"e511eeb59ee910afc25bc84d56e1c6c58e70c571",
 atlas:Object.freeze({size:Object.freeze([1440,144]),sha256:"43938fb1a31166cd96b13b9931676453b3d0e4d4822fb1b6c19e23d1c4ec1b1b",qualifiedBrowser:false}),
 cleanTableSHA256:"2249e092ca03b3de40c211508702c6f277846f5b69393fd2e7d59d6d130fa46c",
 bakedC75TableSHA256:"7ce457cd2820383513842c34cdf34fd3faf6e18e0c05f60f4d81394563efd425",
 cleanBackingArtifact:18297887301,
 sourceRect:Object.freeze([19,29,124,168]),worldBox:Object.freeze([715,541,98,126]),
 sourceOrder:146,z:930,eligible:false
});
export function assertNoRackInFrozenC75(map){
 if(!map?.painterBands||Object.values(map.painterBands).flat().some(x=>x.effect==="server-rack")||map.serverRackMotion||map.boxes?.["server-rack"])throw Error("Unexpected rack in frozen c75; separately qualify clean native rack scene");
 return Object.freeze({status:"HOLD",reason:"Rack baked into c75; require separate immutable clean table, exact native atlas browser oracle, frontmost dynamic ownership and painter slot",eligible:false});
}
