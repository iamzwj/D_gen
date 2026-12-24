import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {installAuth} from '../server/auth.js';
test('daily limits migrate existing accounts, charge and cap refunds',()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'credit-limits-'));
 const emails=['person@onewo.com','yem15@onewo.com','zhangwj159@onewo.com'];
 fs.writeFileSync(path.join(dir,'auth.json'),JSON.stringify({users:emails.map((email,i)=>({id:String(i),email,credits:20,creditLimit:50,creditsUpdatedOn:'2000-01-01'})),sessions:[],codes:[]}));
 try {
  const auth=installAuth({get(){},post(){}},{dataDir:dir});
  for(const [i,limit] of [30,500,999].entries()){
   assert.equal(auth.spendCredits(String(i),1).credits,limit-1);
   assert.equal(auth.refundCredits(String(i),1000).credits,limit);
  }
 }finally{fs.rmSync(dir,{recursive:true,force:true})}
});

test('totalSpentCredits and estimatedCostYuan track spending, refunds, and chargeAvailableCredits',()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'credit-summary-'));
 fs.writeFileSync(path.join(dir,'auth.json'),JSON.stringify({users:[{id:'u1',email:'person@onewo.com',credits:30,creditLimit:30,creditsUpdatedOn:'2000-01-01'}],sessions:[],codes:[]}));
 try {
  const auth=installAuth({get(){},post(){}},{dataDir:dir});
  assert.equal(auth.seedTotalSpentCredits(100),100);
  assert.equal(auth.seedTotalSpentCredits(999),100);
  auth.spendCredits('u1',10);
  auth.chargeAvailableCredits('u1',5);
  auth.refundCredits('u1',3);
  const summary=auth.getCreditSummary();
  assert.equal(summary.totalSpentCredits,112);
  assert.equal(summary.estimatedCostYuan,3.36);
 }finally{fs.rmSync(dir,{recursive:true,force:true})}
});

test('marketing department accounts get 500 daily credits while higher overrides and non-marketing accounts stay unchanged',()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'marketing-credit-limits-'));
 const today=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Shanghai',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
 const users=[
  {id:'m1',email:'caoyh21@onewo.com',credits:22,creditLimit:30,creditsUpdatedOn:today},
  {id:'m2',email:'shenxx09@onewo.com',credits:30,creditLimit:30,creditsUpdatedOn:'2000-01-01'},
  {id:'vip1',email:'cheny453@onewo.com',credits:999,creditLimit:999,creditsUpdatedOn:today},
  {id:'vip2',email:'zhangwj159@onewo.com',credits:999,creditLimit:999,creditsUpdatedOn:today},
  {id:'yx',email:'lind01@onewo.com',credits:30,creditLimit:30,creditsUpdatedOn:today},
  {id:'pulin1',email:'shaox01@onewo.com',credits:30,creditLimit:30,creditsUpdatedOn:today},
  {id:'pulin2',email:'zhangrs02@onewo.com',credits:30,creditLimit:30,creditsUpdatedOn:today},
  {id:'unassigned',email:'bail24@onewo.com',credits:30,creditLimit:30,creditsUpdatedOn:today},
 ];
 fs.writeFileSync(path.join(dir,'auth.json'),JSON.stringify({users,sessions:[],codes:[]}));
 try {
  const auth=installAuth({get(){},post(){}},{dataDir:dir});
  // m1 spent 8 today (30 -> 22), so migrating quota to 500 yields 492 remaining today.
  assert.equal(auth.getUserCredits('m1'),492);
  assert.equal(auth.getUserCredits('m2'),500);
  // Special higher-quota accounts stay 999.
  assert.equal(auth.getUserCredits('vip1'),999);
  assert.equal(auth.getUserCredits('vip2'),999);
  // Yanxuanjia, Pulin, and unassigned whitelist accounts remain 30.
  assert.equal(auth.getUserCredits('yx'),30);
  assert.equal(auth.getUserCredits('pulin1'),30);
  assert.equal(auth.getUserCredits('pulin2'),30);
  assert.equal(auth.getUserCredits('unassigned'),30);
  const identities=new Map(auth.listAccountIdentities().map((item)=>[item.email,item.identity]));
  for(const email of ['yexf08@onewo.com','ducy06@onewo.com','wangnf@onewo.com','zhangwj159@onewo.com']){
   assert.equal(identities.has(email),true);
   assert.equal(identities.get(email),null);
  }
  assert.equal(identities.get('cheny453@onewo.com'),'marketing');
  assert.equal(identities.get('ligy70@onewo.com'),'marketing');
  assert.equal(identities.get('zhoumt10@onewo.com'),'marketing');
  for(const email of ['shaox01@onewo.com','zhangrs02@onewo.com','wangw78@onewo.com','caily@onewo.com','xieyjz01@onewo.com','bixx01@onewo.com','zhul09@onewo.com']){
   assert.equal(identities.has(email),true);
   assert.equal(identities.get(email),'pulin');
  }
 }finally{fs.rmSync(dir,{recursive:true,force:true})}
});

test('new pulin accounts get 30 daily credits while overlapping marketing accounts stay marketing',()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'pulin-credit-limits-'));
 const today=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Shanghai',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
 const users=[
  {id:'p1',email:'bixx01@onewo.com',credits:30,creditLimit:30,creditsUpdatedOn:'2000-01-01'},
  {id:'m2',email:'zhoumt10@onewo.com',credits:30,creditLimit:30,creditsUpdatedOn:today},
  {id:'m1',email:'ligy70@onewo.com',credits:500,creditLimit:500,creditsUpdatedOn:'2000-01-01'},
 ];
 fs.writeFileSync(path.join(dir,'auth.json'),JSON.stringify({users,sessions:[],codes:[]}));
 try {
  const auth=installAuth({get(){},post(){}},{dataDir:dir});
  assert.equal(auth.getUserCredits('p1'),30);
  assert.equal(auth.getUserCredits('m2'),500);
  assert.equal(auth.getUserCredits('m1'),500);
 }finally{fs.rmSync(dir,{recursive:true,force:true})}
});
