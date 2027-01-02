import * as THREE from 'three';
import '@fontsource-variable/fredoka'
import './style.scss'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import gsap from "gsap"

const canvas = document.querySelector(".experience-canvas")
const sizes = {
  height: window.innerHeight,
  width: window.innerWidth
}

/**
 * Importing the Modals
 */
const modals = {
  work:document.querySelector(".modal.work"),
  about:document.querySelector(".modal.about"),
  contact:document.querySelector(".modal.contact"),
}

/**
 * Modal exit button
 */
let touchHappened = false
document.querySelectorAll(".modal-exit-button").forEach((button) => {
  button.addEventListener("touchend", (event) => {
    touchHappened = true
    const modal = event.target.closest(".modal")
    hideModal(modal)
  },{passive: false})
  button.addEventListener("click", (event) => {
    if(touchHappened) return
    const modal = event.target.closest(".modal")
    hideModal(modal)
  },{passive: false})
})

const overlay = document.querySelector(".overlay")
let activeModal = null

const showModal = (modal) => {
  activeModal = modal
  overlay.style.display = "block"
  modal.style.display = "block"

  gsap.set([overlay,modal], {opacity: 0})
  gsap.to([overlay,modal], {
    opacity: 1, 
    duration: 0.5
  })
}

const hideModal = (modal) =>{
  activeModal = null
  gsap.to([overlay, modal], {
    opacity: 0,
    duration: 0.5,
    onComplete: () => {
      overlay.style.display = "none"
      modal.style.display = "none"
    }
  })
}

overlay.addEventListener("click", () => {
  if(activeModal) hideModal(activeModal)
})

const xAxisFans = []
const yAxisFans = [] 

const raycasterObjects = []
let currentIntersects = []

// make them objects hover
let hoveredObject = null

const getTilt = (name) => {
  if(name.includes("About_Button")) return -0.3
  if(name.includes("_Button")) return 0.3
  return 0
}

const setHover = (object, isHovering) => {
  const size = isHovering ? 1.2 : 1
  gsap.to(object.scale, {
    x: size,
    y: size,
    z: size,
    duration: 0.3,
    ease: "back.out(2)",
    overwrite: true
  })

  const tilt = isHovering ? getTilt(object.name) : 0
  gsap.to(object.rotation, {
    x: object.userData.startRotation.x + tilt,
    duration: 0.3,
    ease: 'back.out(2)',
    overwrite: true
  })
  
  const lift = isHovering && (object.name.includes("Name_Letter") || object.name.includes("Boba")) ? 0.15 : 0
  gsap.to(object.position, {
    y: object.userData.startPosition.y + lift,
    duration: 0.3,
    ease: 'back.out(2)',
    overwrite: true
  })


}

const makeHitbox = (object) => {
  const box = new THREE.Box3().setFromObject(object)
  const size = box.getSize(new THREE.Vector3())

  const hitbox = new THREE.Mesh(new THREE.BoxGeometry( size.x, size.y * 1.5, size.z ))
  box.getCenter(hitbox.position)
  hitbox.visible = false

  hitbox.name = object.name
  hitbox.userData.target = object
  scene.add(hitbox)
  return hitbox
}

const socialLinks = {
  GitHub : "https://github.com/vashhdev",
  LinkedIn : "https://www.linkedin.com/in/vashisthapandya/",
  Instagram : "https://www.instagram.com/vashistha1802/",
}
const raycaster = new THREE.Raycaster()
const pointer = new THREE.Vector2()

/**
 * Loading Screen
 */
const loadingScreen = document.querySelector(".loading-screen")
const loadingFill = document.querySelector(".loading-bar-fill")

THREE.DefaultLoadingManager.onProgress = (url, loaded, total) => {
  loadingFill.style.width = `${(loaded / total) * 100}%`
}

THREE.DefaultLoadingManager.onLoad = () => {
  gsap.to(loadingScreen, {
    opacity: 0,
    duration: 0.8,
    delay: 0.4,
    onComplete: () => loadingScreen.remove()
  })
}
/**
 * Loaders
 */
const textureLoader = new THREE.TextureLoader()

// Model Loader
const dracoLoader = new DRACOLoader()
dracoLoader.setDecoderPath('/draco/')

// Main GLTF Loader
const loader = new GLTFLoader()
loader.setDRACOLoader(dracoLoader)

const environmentMap = new THREE.CubeTextureLoader()
  .setPath( 'textures/skybox/' )
  .load( [
          'px.webp',
          'nx.webp',
          'py.webp',
          'ny.webp',
          'pz.webp',
          'nz.webp',
       ] )

const textureMap = {
  First: {
    day: "/textures/room/day/first_texture_set_day.webp",
    night: "/textures/room/night/first_texture_set_night.webp",
  },
  Second: {
    day: "/textures/room/day/second_texture_set_day.webp",
    night: "/textures/room/night/second_texture_set_night.webp",
  },
  Third: {
    day: "/textures/room/day/third_texture_set_day.webp",
    night: "/textures/room/night/third_texture_set_night.webp",
  },
  Fourth: {
    day: "/textures/room/day/fourth_texture_set_day.webp",
    night: "/textures/room/night/fourth_texture_set_night.webp",
  },
}

const loadedTexture = {
  day: {},
  night: {}
}

const loadTexture = (path) => {
  const texture = textureLoader.load(path)
  texture.flipY = false
  texture.colorSpace = THREE.SRGBColorSpace
  texture.minFilter = THREE.LinearFilter
  return texture
}

// Adding the Fade effect
const nightMix = { value: 0 }

const addFade = (material, nightTexture) => {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.nightMap = { value: nightTexture}
    shader.uniforms.nightMix = nightMix
    shader.fragmentShader = `
      uniform sampler2D nightMap;
      uniform float nightMix;
    ` + shader.fragmentShader.replace("#include <map_fragment>", `
        vec4 dayColor = texture2D(map, vMapUv);
        vec4 nightColor = texture2D(nightMap, vMapUv);
        diffuseColor *= mix(dayColor, nightColor, nightMix);        
      `)
  }
}

const roomMaterials = {}

Object.entries(textureMap).forEach(([key, paths]) => {
  loadedTexture.day[key] = loadTexture(paths.day)
  loadedTexture.night[key] = loadTexture(paths.night)
  roomMaterials[key] = new THREE.MeshBasicMaterial({ map: loadedTexture.day[key] })
  addFade(roomMaterials[key], loadedTexture.night[key])
})

const themeButton = document.querySelector(".theme-button")
let isNight = false

themeButton.addEventListener("click", () => {
  isNight = !isNight
  gsap.to(nightMix, {
    value: isNight ? 1 : 0,
    duration: 1.2,
    ease: "power2.inOut",
    overwrite: true
  })
})

const glassMaterial = new THREE.MeshPhysicalMaterial({
          color: 0xffffff,
          metalness: 0,
          roughness: 0.05,
          transmission: 1,
          ior: 1.5,
          thickness: 0.1,
          envMap: environmentMap,
          envMapIntensity: 1,
          depthWrite: false,
        })
const screenWallpaper = textureLoader.load('/textures/video/screen.webp')
screenWallpaper.flipY = false

/**
 * Main Mousemove event listener for Raycaster
 */
window.addEventListener("mousemove", (event) => {
  touchHappened = false
  pointer.x = (event.clientX / window.innerWidth) * 2 - 1
  pointer.y = - (event.clientY / window.innerHeight) * 2 + 1
})

/**
 * Fix for unplanned dragging click opens links
 */
const pressStart = { x: 0 , y: 0 }

window.addEventListener("pointerdown", (event) => {
  pressStart.x = event.clientX
  pressStart.y = event.clientY
})

const wasDrag = (x, y) => Math.hypot(x - pressStart.x, y - pressStart.y) > 8

/**
 * Fix for Mobile Touch Events
 */
window.addEventListener("touchstart", (event) => {
  if(event.target.closest(".modal, .overlay, .loading-screen, .theme-button")) return
  event.preventDefault()
  pointer.x = (event.touches[0].clientX / window.innerWidth) * 2 - 1
  pointer.y = - (event.touches[0].clientY / window.innerHeight) * 2 + 1
},
{passive: false}
)
 
window.addEventListener("touchend", (event) => {
  if(event.target.closest(".modal, .overlay, .loading-screen, .theme-button")) return
  event.preventDefault()
  const touch = event.changedTouches[0]
  if(!wasDrag(touch.clientX, touch.clientY)) handleRaycasterInteraction()
  pointer.set(-2, -2)
},
{passive: false}
)
 
function handleRaycasterInteraction(){
  if(currentIntersects.length > 0){
    const object = currentIntersects[0].object

    Object.entries(socialLinks).forEach(([key, url]) => {
      if(object.name.includes(key)){
        const newWindow = window.open()
        newWindow.opener = null
        newWindow.location= url
        newWindow.target = "_blank"
        newWindow.rel = "noopener noreferrer"
      }
    })

    if(object.name.includes("Work_Button")){
      showModal(modals.work)
    }else if(object.name.includes("About_Button")){
      showModal(modals.about)
    }else if(object.name.includes("Contact_Button")){
      showModal(modals.contact)
    }
  }
}

/**
 * The On Click Event Listener
 */
window.addEventListener("click", (event) => {
  if(event.target.closest(".modal, .overlay, .loading-screen, .theme-button")) return
  if(wasDrag(event.clientX, event.clientY)) return
  handleRaycasterInteraction()
})

loader.load("models/Room_Portfolio.glb", (glb) => {
  
  glb.scene.traverse(child => {
    if(child.isMesh){
      if(child.name.includes("Raycaster")){
        const moves = ["Name_Letter","Boba","_Button"].some(word => child.name.includes(word))
        raycasterObjects.push(moves ? makeHitbox(child) : child)
        child.userData.startRotation = child.rotation.clone()
        child.userData.startPosition = child.position.clone()
      }
      
      if(child.name.includes("Water")){
        child.material = new THREE.MeshBasicMaterial({
          color: 0x558BC8,
          transparent: true,
          opacity: 0.66,
          depthWrite: false,
        })
      }
      else if(child.name.includes("Glass")){  
        child.material = glassMaterial
      }
      else if(child.name.includes("Screen")){  
        child.material = new THREE.MeshBasicMaterial({
          map: screenWallpaper,
        })
      }
      else {
      Object.keys(textureMap).forEach(key => {
        if(child.name.includes(key)){
          child.material = roomMaterials[key]

        if(child.name.includes("Fan")){
          if(child.name.includes("Fan_2") || child.name.includes("Fan_4")){
            xAxisFans.push(child)
          }
          else{
            yAxisFans.push(child)
          }
        }
      }
      })
    }
    }

    

    
  })
  scene.add(glb.scene)
})

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera( 35, sizes.width / sizes.height, 0.1, 1000 );
camera.position.set(17.124194827547704, 10.63689366418896, 16.806173610872285);
const renderer = new THREE.WebGLRenderer({canvas: canvas, antialias: true});
renderer.setSize( sizes.width, sizes.height );
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))


/**
 * Orbit Controls
 */

const controls = new OrbitControls( camera, renderer.domElement );
controls.enableDamping = true
controls.dampingFactor = 0.05
controls.target.set(-0.3675361566862547, 3.5279241366350726, -1.044819283365775)
controls.update()

/**
 * Event Listeners
 */
window.addEventListener("resize", () => {
  sizes.width = window.innerWidth;
  sizes.height = window.innerHeight;

  // Update the camera
  camera.aspect = sizes.width / sizes.height
  camera.updateProjectionMatrix()

  // Update the renderer
  renderer.setSize( sizes.width, sizes.height );
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
})

const render = () => {
  controls.update()

  // Animate Fans
  xAxisFans.forEach(fan => {
    fan.rotation.x += 0.01
  })
  yAxisFans.forEach(fan => {
    fan.rotation.y += 0.01
  })

  /**
   * Raycaster
   */
  raycaster.setFromCamera( pointer, camera )

  // Calculate the Objects intersecting the ray
  currentIntersects = activeModal ? [] : raycaster.intersectObjects( raycasterObjects )

  const hit = currentIntersects[0]?.object
  const target = hit?.name.includes("Hover") ? (hit.userData.target ?? hit) : null

  if(target !== hoveredObject){
    if(hoveredObject) setHover(hoveredObject, false)
    if(target) setHover(target, true)
    hoveredObject = target
  }

  canvas.style.cursor = hit?.name.includes("Pointer") ? "pointer" : "default" 

  renderer.render( scene, camera );
  window.requestAnimationFrame(render)
}

render();