// Prints the Google Wallet object fields the app sends for one card, so the
// per-service lines can be checked without calling Google.
import {policyFromProgram, walletFields} from "../lib/policy.mjs";

const policy = policyFromProgram({id:"gioushy", goal:5, discount:100, cooldownHours:24, stampFilled:"●", stampEmpty:"○", stampsLabel:"الأختام", pointsLabel:"Visits · الزيارات", offerLabel:"Current offer · العرض الحالي"});
const member = {id:"ABCD1234", name:"سارة أحمد", stamps:3};
const services = [
  {id:"HAIR1", name:"براشينج للشعر", goal:5, rewardText:"براشينج مجاني", stamps:3, active:true},
  {id:"PEDI1", name:"باديكير", goal:3, rewardText:"باديكير مجاني", stamps:3, active:true}
];

console.log("== program with services");
console.log(JSON.stringify(walletFields(policy, member, services), null, 2));
console.log("== program without services");
console.log(JSON.stringify(walletFields(policy, member, []), null, 2));
