import {it,expect,vi} from 'vitest'
import {introVoulue,requeteDe,toucheDe} from './intro'
import {veillerFin} from './frappe'
function verifieFin(envoye:boolean,ms:number) {
  vi.useFakeTimers()
  try {
    let count=0
    const veille=veillerFin(()=>{count+=1})
    if (envoye) veille.envoye()
    vi.advanceTimersByTime(ms)
    expect(count).toBe(1)
  } finally {vi.useRealTimers()}
}
it('secours',()=>verifieFin(true,25000))
it('ultime',()=>verifieFin(false,120000))
it('texte',()=>expect(introVoulue('?texte',true)).toBe(false))
it('casse',()=>expect(requeteDe('?requete=Hello')).toBe('Hello'))
it('parametre',()=>expect(introVoulue('?requete=sansintro',true)).toBe(true))
it('longueur',()=>expect(requeteDe('?requete='+'a'.repeat(81))).toHaveLength(80))
it('clavier',()=>expect(toucheDe('?')).toBe(','))
it('accent',()=>expect(toucheDe('é')).toBe('e'))
