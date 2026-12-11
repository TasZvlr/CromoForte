import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  isSafeMediaUrl,
  orderTrackQuerySchema,
  quoteSimulatorSchema,
} from '../../src/shared/schemas.js';

const BASE_VALID_QUOTE = {
  customerSegment: 'automotivo_particular',
  customerName: 'Carlos Eduardo',
  customerEmail: '',
  customerPhone: '(71) 99102-2674',
  cityState: 'Salvador - BA',
  companyDocument: '',
  vehicleType: 'carro',
  partName: 'Para-choque dianteiro Opala',
  substrateMaterial: 'aco_ferro',
  serviceTitle: 'Cromagem Decorativa',
  partCondition: 'desgaste_leve',
  notes: 'Peça inteira com 1,60m de comprimento e cromo antigo opaco.',
  websiteHp: '',
};

describe('Schemas unit tests', () => {
  it('validates safe media URLs and rejects unsafe schemes or traversal', () => {
    assert.equal(isSafeMediaUrl('/media/123e4567-e89b-12d3-a456-426614174000.jpg'), true);
    assert.equal(isSafeMediaUrl('/media/123e4567-e89b-12d3-a456-426614174000.webp'), true);
    assert.equal(isSafeMediaUrl('/images/logo-cromoforte.webp'), true);
    assert.equal(isSafeMediaUrl('https://cdn.cromoforte.com.br/foto.png'), true);

    assert.equal(isSafeMediaUrl('javascript:alert(1)'), false);
    assert.equal(isSafeMediaUrl('http://cdn.cromoforte.com.br/foto.png'), false);
    assert.equal(isSafeMediaUrl('data:image/svg+xml,<svg/>'), false);
    assert.equal(isSafeMediaUrl('/media/../secret.jpg'), false);
    assert.equal(isSafeMediaUrl('/images/logo.jpg\r\nSet-Cookie: a=1'), false);
  });

  it('accepts quote submissions with empty, omitted or valid email and rejects invalid email', () => {
    const emptyEmailRes = quoteSimulatorSchema.safeParse(BASE_VALID_QUOTE);
    assert.equal(emptyEmailRes.success, true);
    if (emptyEmailRes.success) {
      assert.equal(emptyEmailRes.data.customerEmail, '');
      assert.equal(emptyEmailRes.data.customerPhone, '71991022674');
    }

    const { customerEmail: _omitted, ...withoutEmail } = BASE_VALID_QUOTE;
    const omittedRes = quoteSimulatorSchema.safeParse(withoutEmail);
    assert.equal(omittedRes.success, true);
    if (omittedRes.success) {
      assert.equal(omittedRes.data.customerEmail, '');
    }

    const validEmailRes = quoteSimulatorSchema.safeParse({
      ...BASE_VALID_QUOTE,
      customerEmail: 'cliente@exemplo.com.br',
    });
    assert.equal(validEmailRes.success, true);

    const invalidEmailRes = quoteSimulatorSchema.safeParse({
      ...BASE_VALID_QUOTE,
      customerEmail: 'email-invalido',
    });
    assert.equal(invalidEmailRes.success, false);
  });

  it('rejects invalid phone numbers and header injection line breaks', () => {
    const badPhone = quoteSimulatorSchema.safeParse({
      ...BASE_VALID_QUOTE,
      customerPhone: '7199',
    });
    assert.equal(badPhone.success, false);

    const crlfName = quoteSimulatorSchema.safeParse({
      ...BASE_VALID_QUOTE,
      customerName: 'Joao\r\nBcc: atacante@evil.com',
    });
    assert.equal(crlfName.success, false);
  });

  it('validates tracking code and verifier (4 digits or email)', () => {
    assert.equal(
      orderTrackQuerySchema.safeParse({ trackingCode: 'cf-abcd-2345', verifier: '2674' }).success,
      true
    );
    assert.equal(
      orderTrackQuerySchema.safeParse({
        trackingCode: 'CF-ABCD-2345',
        verifier: 'cliente@exemplo.com.br',
      }).success,
      true
    );
    assert.equal(
      orderTrackQuerySchema.safeParse({ trackingCode: 'INVALIDO', verifier: '2674' }).success,
      false
    );
    assert.equal(
      orderTrackQuerySchema.safeParse({ trackingCode: 'CF-ABCD-2345', verifier: '123' }).success,
      false
    );
  });
});
