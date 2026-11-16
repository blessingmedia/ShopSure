import test from 'node:test';
import assert from 'node:assert/strict';
import {validateDeliveryAddress} from '../src/domain/delivery.js';
import {registerCustomer,validateCustomerForm,requestDemoRecovery} from '../src/services/authMock.js';
test('town alone never confirms address coverage',()=>{const address={name:'Demo',street:'123 Fictional Lane',phone:'0770000000',area:'outside'};assert.throws(()=>validateDeliveryAddress('Gweru',address,['Gweru']),/coverage/);assert.equal(validateDeliveryAddress('Gweru',{...address,area:'gweru-central'},['Gweru']),true)});
test('mock auth validates forms and recovery without role input or real messages',()=>{assert.equal(registerCustomer({name:'Demo',role:'admin'}).role,'customer');assert.throws(()=>validateCustomerForm({email:'invalid',password:'demo-only',name:'Demo'}),/valid/);assert.match(requestDemoRecovery('demo@example.test'),/No email or SMS was sent/)});
