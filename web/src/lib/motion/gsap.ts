import { useGSAP } from '@gsap/react'
import gsap from 'gsap'

export const useEntranceAnimation = (ref: React.RefObject<HTMLElement | null>, index: number = 0) => {
  useGSAP(() => {
    if (!ref.current) return
    
    gsap.fromTo(
      ref.current,
      { 
        opacity: 0, 
        y: 20, 
        scale: 0.95 
      },
      { 
        opacity: 1, 
        y: 0, 
        scale: 1,
        duration: 0.6, 
        delay: index * 0.05,
        ease: 'expo.out' 
      }
    )
  }, { scope: ref })
}

export const useShakeAnimation = (ref: React.RefObject<HTMLElement | null>) => {
  const { contextSafe } = useGSAP({ scope: ref })
  
  const shake = contextSafe(() => {
    if (!ref.current) return
    gsap.to(ref.current, {
      x: 'random(-4, 4)',
      y: 'random(-4, 4)',
      rotation: 'random(-2, 2)',
      duration: 0.1,
      repeat: 5,
      yoyo: true,
      ease: 'none',
      onComplete: () => {
        gsap.to(ref.current, { x: 0, y: 0, rotation: 0, duration: 0.2 })
      }
    })
  })
  
  return shake
}
