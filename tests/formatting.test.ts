import {describe,it,expect} from 'vitest';
import {csvCell,money} from '../apps/web/src/lib/utils.js';
describe('Financial presentation and safe CSV',()=>{
 it('preserves negative numeric profit values',()=>{expect(csvCell(-12500)).toBe('"-12500"');});
 it('neutralizes formulas in user-supplied strings without changing the original text',()=>{expect(csvCell('=SUM(A1:A9)')).toBe('"\'=SUM(A1:A9)"');expect(csvCell('-malicious')).toBe('"\'-malicious"');});
 it('escapes quotes and retains meaningful compact precision',()=>{expect(csvCell('Client "A"')).toBe('"Client ""A"""');expect(money(123450000,true)).toBe('$1.2M');});
});
