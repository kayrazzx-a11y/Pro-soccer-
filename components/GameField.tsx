import React, { useRef, useEffect, useMemo, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { PerspectiveCamera, Environment, SoftShadows, SpotLight } from '@react-three/drei';
import * as THREE from 'three';
import { FIELD_LENGTH, FIELD_WIDTH, Team, GameState } from '../types';
import { PLAYER_SPEED, BALL_FRICTION, SHOOT_FORCE, PASS_FORCE, DRIBBLE_DISTANCE, TACKLE_RANGE, TACKLE_FORCE, AI_PASS_DECISION_TIME, AI_SHOOTING_RANGE, AI_TACKLE_CHANCE, STEAL_RANGE, STEAL_CHANCE, AI_PASS_ACCURACY_CONE, AI_SPEED } from '../constants';

// --- Types ---
interface GameFieldProps {
  gameState: GameState;
  setGameState: (s: GameState) => void;
  inputVector: { x: number, y: number };
  action: 'SHOOT' | 'PASS' | 'TACKLE' | null;
  isPressing: boolean;
  swipeVector: { x: number, y: number } | null;
  clearAction: () => void;
  onGoal: (team: Team) => void;
  onFoul: () => void;
  showcaseAnim?: 'SLIDE' | 'DRIBBLE';
}

// --- Materials ---
const materials = {
  grass: new THREE.MeshStandardMaterial({ color: '#1a472a', roughness: 0.8, metalness: 0.1 }),
  line: new THREE.MeshBasicMaterial({ color: 'white', opacity: 0.8, transparent: true }),
  skin: new THREE.MeshStandardMaterial({ color: '#d4aa70', roughness: 0.6 }),
  ball: new THREE.MeshStandardMaterial({ color: 'white', roughness: 0.3, metalness: 0.2 }),
  post: new THREE.MeshStandardMaterial({ color: 'white', metalness: 0.5, roughness: 0.1 }),
  net: new THREE.MeshBasicMaterial({ color: '#eee', wireframe: true, opacity: 0.3, transparent: true }),
  stadium: new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.7 }),
  crowdColors: [
    new THREE.MeshBasicMaterial({ color: '#ef4444' }),
    new THREE.MeshBasicMaterial({ color: '#3b82f6' }),
    new THREE.MeshBasicMaterial({ color: '#ffffff' }),
    new THREE.MeshBasicMaterial({ color: '#fbbf24' }),
  ]
};

interface PlayerProps {
  position: THREE.Vector3 | [number, number, number];
  rotation: number;
  team: Team;
  isActive?: boolean;
  velocityLength?: number;
  isTackling?: boolean;
  isFallen?: boolean;
  // Animation Showcase Props
  specialAnim?: 'SLIDE' | 'DRIBBLE' | 'STUMBLE' | null;
  animTime?: number; // Elapsed time for special anim
}

// --- Animated Player Component ---
const Player: React.FC<PlayerProps> = ({ position, rotation, team, isActive, velocityLength = 0, isTackling, isFallen, specialAnim, animTime = 0 }) => {
  const group = useRef<THREE.Group>(null);
  const leftLeg = useRef<THREE.Mesh>(null);
  const rightLeg = useRef<THREE.Mesh>(null);
  const leftArm = useRef<THREE.Mesh>(null);
  const rightArm = useRef<THREE.Mesh>(null);
  const body = useRef<THREE.Group>(null);

  // Team Colors
  const kitColor = team === Team.HOME ? '#dc2626' : '#2563eb';
  const socksColor = team === Team.HOME ? '#dc2626' : '#2563eb';

  useFrame((state) => {
    if (!group.current) return;
    
    const t = state.clock.getElapsedTime();

    // --- SPECIAL SHOWCASE ANIMATIONS ---
    if (specialAnim) {
        // Reset base transforms
        if (specialAnim !== 'SLIDE' && specialAnim !== 'STUMBLE') {
            group.current.rotation.x = 0;
            group.current.position.y = 0;
            group.current.rotation.z = 0; // Reset lean
            if (body.current) {
                 body.current.rotation.x = 0;
                 body.current.rotation.z = 0;
            }
        }

        if (specialAnim === 'SLIDE') {
            const cycle = animTime; 
            
            if (cycle < 0.8) {
                // Sprinting
                const runSpeed = 20;
                if (leftLeg.current) leftLeg.current.rotation.x = Math.sin(cycle * runSpeed) * 1.2;
                if (rightLeg.current) rightLeg.current.rotation.x = Math.sin(cycle * runSpeed + Math.PI) * 1.2;
                if (body.current) body.current.rotation.x = 0.3; // Aggressive lean
                group.current.rotation.x = 0;
                group.current.position.y = 0;
            } else if (cycle < 2.0) {
                // THE TACKLE
                const slideProg = Math.min((cycle - 0.8) * 3, 1); 
                
                // Drop to ground
                group.current.rotation.x = THREE.MathUtils.lerp(0, -Math.PI/2.2, slideProg);
                group.current.position.y = THREE.MathUtils.lerp(0, 0.2, slideProg);
                group.current.rotation.y = rotation + THREE.MathUtils.lerp(0, -0.5, slideProg);

                if (rightLeg.current) rightLeg.current.rotation.x = THREE.MathUtils.lerp(0, -0.2, slideProg);
                if (leftLeg.current) leftLeg.current.rotation.x = THREE.MathUtils.lerp(0, 1.5, slideProg);
                
                if (leftArm.current) leftArm.current.rotation.z = -1.0;
                if (rightArm.current) rightArm.current.rotation.z = 0.5;
                if (body.current) body.current.rotation.x = 0;
            } else {
                // Recovery
                const recProg = Math.min((cycle - 2.0), 1);
                group.current.rotation.x = THREE.MathUtils.lerp(-Math.PI/2.2, 0, recProg);
                group.current.rotation.y = THREE.MathUtils.lerp(rotation - 0.5, rotation, recProg);
                group.current.position.y = THREE.MathUtils.lerp(0.2, 0, recProg);
                
                if (rightLeg.current) rightLeg.current.rotation.x = THREE.MathUtils.lerp(-0.2, 0, recProg);
                if (leftLeg.current) leftLeg.current.rotation.x = THREE.MathUtils.lerp(1.5, 0, recProg);
                if (leftArm.current) leftArm.current.rotation.z = THREE.MathUtils.lerp(-1.0, 0, recProg);
            }
            return;
        }

        if (specialAnim === 'DRIBBLE') {
            const cycle = animTime;
            
            if (cycle < 1.0) {
                // Approach
                const runSpeed = 15;
                if (leftLeg.current) leftLeg.current.rotation.x = Math.sin(cycle * runSpeed) * 0.8;
                if (rightLeg.current) rightLeg.current.rotation.x = Math.sin(cycle * runSpeed + Math.PI) * 0.8;
            } else if (cycle < 1.6) {
                // FEINT
                const feintProg = (cycle - 1.0) / 0.6;
                
                let leanZ = 0;
                if (feintProg < 0.5) {
                    // Drop shoulder left
                    leanZ = -0.5 * Math.sin(feintProg * Math.PI * 2);
                } else {
                    // Exit right
                    leanZ = 0.3; 
                }
                
                if (body.current) {
                    body.current.rotation.z = THREE.MathUtils.lerp(body.current.rotation.z, leanZ, 0.3);
                    body.current.rotation.y = -leanZ * 0.5; 
                }

                const fastStep = 35;
                if (leftLeg.current) leftLeg.current.rotation.x = Math.cos(cycle * fastStep) * 0.5;
                if (rightLeg.current) rightLeg.current.rotation.x = Math.cos(cycle * fastStep + Math.PI) * 0.5;
                
                // Wide arms
                if (leftArm.current) leftArm.current.rotation.z = -0.8;
                if (rightArm.current) rightArm.current.rotation.z = 0.8;

            } else {
                // Sprint away
                const runSpeed = 22;
                if (body.current) {
                    body.current.rotation.z = THREE.MathUtils.lerp(body.current.rotation.z, 0, 0.1);
                    body.current.rotation.y = 0;
                }
                if (leftLeg.current) leftLeg.current.rotation.x = Math.sin(cycle * runSpeed) * 1.2;
                if (rightLeg.current) rightLeg.current.rotation.x = Math.sin(cycle * runSpeed + Math.PI) * 1.2;
                if (leftArm.current) leftArm.current.rotation.z = 0;
                if (rightArm.current) rightArm.current.rotation.z = 0;
            }
            return;
        }

        if (specialAnim === 'STUMBLE') {
             const cycle = animTime;
             // Immediate stumble
             const stumble = Math.min(cycle * 3, 1);
             if (body.current) {
                 body.current.rotation.x = -0.4 * stumble; // Lean back
                 body.current.rotation.z = 0.3 * stumble; // Off balance
             }
             
             if (leftArm.current) leftArm.current.rotation.x = -2 * stumble;
             if (rightArm.current) rightArm.current.rotation.x = -1.5 * stumble;
             return;
        }
    }

    // --- STANDARD GAME ANIMATIONS ---
    const speed = velocityLength || 0;
    const isRunning = speed > 0.5;
    const runAnimSpeed = 12 + speed * 2;

    if (isFallen) {
        group.current.rotation.x = THREE.MathUtils.lerp(group.current.rotation.x, -Math.PI/2, 0.15);
        group.current.position.y = THREE.MathUtils.lerp(group.current.position.y as number, 0.2, 0.15);
    } else if (isTackling) {
        group.current.rotation.x = THREE.MathUtils.lerp(group.current.rotation.x, -Math.PI/2.5, 0.3);
        group.current.position.y = 0.4;
        if (rightLeg.current) rightLeg.current.rotation.x = -Math.PI/4;
        if (leftLeg.current) leftLeg.current.rotation.x = Math.PI/6;
    } else {
        group.current.rotation.x = THREE.MathUtils.lerp(group.current.rotation.x, 0, 0.2);
        if (Math.abs(group.current.position.y) > 0.1) {
           group.current.position.y = THREE.MathUtils.lerp(group.current.position.y as number, 0, 0.2);
        }
        
        if (leftLeg.current && rightLeg.current && leftArm.current && rightArm.current) {
            if (isRunning) {
                leftLeg.current.rotation.x = Math.sin(t * runAnimSpeed) * 0.8;
                rightLeg.current.rotation.x = Math.sin(t * runAnimSpeed + Math.PI) * 0.8;
                leftArm.current.rotation.x = Math.sin(t * runAnimSpeed + Math.PI) * 0.6;
                rightArm.current.rotation.x = Math.sin(t * runAnimSpeed) * 0.6;
            } else {
                leftLeg.current.rotation.x = THREE.MathUtils.lerp(leftLeg.current.rotation.x, 0, 0.1);
                rightLeg.current.rotation.x = THREE.MathUtils.lerp(rightLeg.current.rotation.x, 0, 0.1);
                leftArm.current.rotation.x = Math.sin(t * 2) * 0.05;
                rightArm.current.rotation.x = -Math.sin(t * 2) * 0.05;
            }
        }
    }
  });

  return (
    <group ref={group} position={position} rotation={[0, rotation, 0]}>
      {isActive && !isFallen && !specialAnim && (
        <group position={[0, 2.6, 0]}>
           <mesh rotation={[Math.PI, 0, 0]}>
             <coneGeometry args={[0.15, 0.3, 4]} />
             <meshBasicMaterial color="#fbbf24" toneMapped={false} />
           </mesh>
        </group>
      )}
      <group ref={body} position={[0, 0.9, 0]}>
        <mesh position={[0, 0.15, 0]} castShadow>
          <boxGeometry args={[0.45, 0.55, 0.25]} />
          <meshStandardMaterial color={kitColor} />
        </mesh>
        <mesh position={[0, 0.6, 0]} castShadow>
          <boxGeometry args={[0.25, 0.3, 0.3]} />
          <primitive object={materials.skin} />
        </mesh>
        <mesh position={[0, 0.76, 0]} castShadow>
           <boxGeometry args={[0.27, 0.05, 0.32]} />
           <meshStandardMaterial color="#111" />
        </mesh>
        <group position={[-0.32, 0.3, 0]} ref={leftArm}>
           <mesh position={[0, -0.25, 0]} castShadow>
             <boxGeometry args={[0.14, 0.5, 0.14]} />
             <meshStandardMaterial color={kitColor} />
           </mesh>
           <mesh position={[0, -0.6, 0]}>
             <boxGeometry args={[0.12, 0.25, 0.12]} />
             <primitive object={materials.skin} />
           </mesh>
        </group>
        <group position={[0.32, 0.3, 0]} ref={rightArm}>
           <mesh position={[0, -0.25, 0]} castShadow>
             <boxGeometry args={[0.14, 0.5, 0.14]} />
             <meshStandardMaterial color={kitColor} />
           </mesh>
           <mesh position={[0, -0.6, 0]}>
             <boxGeometry args={[0.12, 0.25, 0.12]} />
             <primitive object={materials.skin} />
           </mesh>
        </group>
      </group>
      <group position={[-0.15, 0.7, 0]} ref={leftLeg}>
         <mesh position={[0, -0.35, 0]} castShadow>
            <cylinderGeometry args={[0.09, 0.07, 0.7]} />
            <meshStandardMaterial color={socksColor} />
         </mesh>
      </group>
      <group position={[0.15, 0.7, 0]} ref={rightLeg}>
         <mesh position={[0, -0.35, 0]} castShadow>
            <cylinderGeometry args={[0.09, 0.07, 0.7]} />
            <meshStandardMaterial color={socksColor} />
         </mesh>
      </group>
    </group>
  );
};

const Referee = ({ ballPos }: { ballPos: THREE.Vector3 }) => {
    const refRef = useRef<THREE.Group>(null);
    const [pos] = useState(new THREE.Vector3(5, 0, 5));
    useFrame((state, delta) => {
        if (refRef.current) {
            const targetX = ballPos.x + 5; 
            const targetZ = ballPos.z;
            pos.x = THREE.MathUtils.lerp(pos.x, targetX, delta * 1.5);
            pos.z = THREE.MathUtils.lerp(pos.z, targetZ, delta * 1.5);
            pos.x = THREE.MathUtils.clamp(pos.x, -FIELD_WIDTH/2 + 2, FIELD_WIDTH/2 - 2);
            pos.z = THREE.MathUtils.clamp(pos.z, -FIELD_LENGTH/2 + 2, FIELD_LENGTH/2 - 2);
            refRef.current.position.copy(pos);
            refRef.current.lookAt(ballPos);
            refRef.current.position.y = Math.abs(Math.sin(state.clock.elapsedTime * 5)) * 0.1;
        }
    });
    return (
        <group ref={refRef}>
            <group position={[0, 0.9, 0]}>
                <mesh castShadow>
                    <boxGeometry args={[0.4, 0.5, 0.2]} />
                    <meshStandardMaterial color="#eab308" />
                </mesh>
                <mesh position={[0, 0.55, 0]}>
                    <boxGeometry args={[0.2, 0.25, 0.25]} />
                    <primitive object={materials.skin} />
                </mesh>
                <mesh position={[0, -0.4, 0]}>
                     <boxGeometry args={[0.41, 0.3, 0.21]} />
                     <meshStandardMaterial color="black" />
                </mesh>
            </group>
        </group>
    );
};

const Crowd = () => {
    const count = 400;
    const stands = useMemo(() => {
        const items = [];
        for(let i=0; i<count; i++) {
            const x = -(FIELD_WIDTH/2 + 8 + Math.random()*5);
            const y = 2 + Math.random() * 8;
            const z = (Math.random() - 0.5) * FIELD_LENGTH;
            items.push({ pos: [x, y, z], color: Math.floor(Math.random() * 4) });
        }
        for(let i=0; i<count; i++) {
            const x = (FIELD_WIDTH/2 + 8 + Math.random()*5);
            const y = 2 + Math.random() * 8;
            const z = (Math.random() - 0.5) * FIELD_LENGTH;
            items.push({ pos: [x, y, z], color: Math.floor(Math.random() * 4) });
        }
        return items;
    }, []);
    return (
        <group>
            {stands.map((fan, i) => (
                <mesh key={i} position={fan.pos as [number,number,number]}>
                    <boxGeometry args={[0.4, 0.6, 0.4]} />
                    <primitive object={materials.crowdColors[fan.color]} />
                </mesh>
            ))}
        </group>
    )
}

const Stadium = () => {
  return (
    <group>
      <mesh position={[FIELD_WIDTH/2 + 12, 4, 0]} rotation={[0, 0, -0.3]} receiveShadow>
        <boxGeometry args={[15, 15, FIELD_LENGTH + 20]} />
        <primitive object={materials.stadium} />
      </mesh>
      <mesh position={[-(FIELD_WIDTH/2 + 12), 4, 0]} rotation={[0, 0, 0.3]} receiveShadow>
        <boxGeometry args={[15, 15, FIELD_LENGTH + 20]} />
        <primitive object={materials.stadium} />
      </mesh>
      <mesh position={[0, 2, -(FIELD_LENGTH/2 + 10)]} rotation={[0.2, 0, 0]} receiveShadow>
        <boxGeometry args={[FIELD_WIDTH + 20, 8, 10]} />
        <primitive object={materials.stadium} />
      </mesh>
       <mesh position={[0, 2, (FIELD_LENGTH/2 + 10)]} rotation={[-0.2, 0, 0]} receiveShadow>
        <boxGeometry args={[FIELD_WIDTH + 20, 8, 10]} />
        <primitive object={materials.stadium} />
      </mesh>
      <Crowd />
    </group>
  )
}

const Pitch = () => {
  return (
    <group rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
      <mesh receiveShadow>
        <planeGeometry args={[FIELD_WIDTH + 10, FIELD_LENGTH + 10]} />
        <primitive object={materials.grass} />
      </mesh>
      <group position={[0, 0, 0.03]}>
        <mesh>
            <ringGeometry args={[9, 9.15, 64]} />
            <primitive object={materials.line} />
        </mesh>
        <mesh>
             <planeGeometry args={[FIELD_WIDTH, 0.15]} />
             <primitive object={materials.line} />
        </mesh>
         <mesh position={[FIELD_WIDTH/2, 0, 0]}><planeGeometry args={[0.15, FIELD_LENGTH]} /><primitive object={materials.line} /></mesh>
         <mesh position={[-FIELD_WIDTH/2, 0, 0]}><planeGeometry args={[0.15, FIELD_LENGTH]} /><primitive object={materials.line} /></mesh>
         <mesh position={[0, FIELD_LENGTH/2, 0]}><planeGeometry args={[FIELD_WIDTH, 0.15]} /><primitive object={materials.line} /></mesh>
         <mesh position={[0, -FIELD_LENGTH/2, 0]}><planeGeometry args={[FIELD_WIDTH, 0.15]} /><primitive object={materials.line} /></mesh>
         <group position={[0, FIELD_LENGTH/2 - 8.25, 0]}>
             <mesh position={[0, 8.25, 0]}><planeGeometry args={[40.3, 0.15]} /><primitive object={materials.line} /></mesh>
             <mesh position={[20.15, 0, 0]}><planeGeometry args={[0.15, 16.5]} /><primitive object={materials.line} /></mesh>
             <mesh position={[-20.15, 0, 0]}><planeGeometry args={[0.15, 16.5]} /><primitive object={materials.line} /></mesh>
             <mesh position={[0, -8.25, 0]}><planeGeometry args={[40.3, 0.15]} /><primitive object={materials.line} /></mesh>
         </group>
          <group position={[0, -FIELD_LENGTH/2 + 8.25, 0]}>
             <mesh position={[0, -8.25, 0]}><planeGeometry args={[40.3, 0.15]} /><primitive object={materials.line} /></mesh>
             <mesh position={[20.15, 0, 0]}><planeGeometry args={[0.15, 16.5]} /><primitive object={materials.line} /></mesh>
             <mesh position={[-20.15, 0, 0]}><planeGeometry args={[0.15, 16.5]} /><primitive object={materials.line} /></mesh>
             <mesh position={[0, 8.25, 0]}><planeGeometry args={[40.3, 0.15]} /><primitive object={materials.line} /></mesh>
         </group>
      </group>
    </group>
  );
};

const Goal = ({ position, rotation }: { position: [number, number, number], rotation: number }) => {
  return (
    <group position={position} rotation={[0, rotation, 0]}>
       <mesh position={[0, 2.44, 0]} castShadow material={materials.post}>
         <boxGeometry args={[7.5, 0.15, 0.15]} />
       </mesh>
       <mesh position={[-3.66, 1.22, 0]} castShadow material={materials.post}>
         <cylinderGeometry args={[0.08, 0.08, 2.44]} />
       </mesh>
       <mesh position={[3.66, 1.22, 0]} castShadow material={materials.post}>
         <cylinderGeometry args={[0.08, 0.08, 2.44]} />
       </mesh>
       <mesh position={[0, 1.22, -0.5]} rotation={[0,0,0]}>
          <boxGeometry args={[7.4, 2.4, 1.2]} />
          <primitive object={materials.net} />
       </mesh>
    </group>
  );
};

// --- SHOWCASE ENGINE ---
const ShowcaseEngine = ({ type }: { type: 'SLIDE' | 'DRIBBLE' }) => {
    const { camera } = useThree();
    
    // FIXED CAMERA SETUP - No more hallucinations!
    useEffect(() => {
        camera.position.set(8, 5, 4);
        camera.lookAt(0, 1, 0);
    }, [camera, type]);

    const [time, setTime] = useState(0);
    
    // Objects for rendering positions
    const mainPlayer = useRef({ pos: new THREE.Vector3(), rot: 0 });
    const opponent = useRef({ pos: new THREE.Vector3(), rot: Math.PI });
    const ball = useRef({ pos: new THREE.Vector3(), vel: new THREE.Vector3() });
    
    // Proper Object3D for Spotlight target
    const lightTarget = useMemo(() => new THREE.Object3D(), []);

    useFrame((state, delta) => {
        const loopDur = 3.5;
        const t = state.clock.getElapsedTime() % loopDur;
        setTime(t);

        // Simple linear movements to avoid clipping/writhing
        if (type === 'SLIDE') {
            // Opponent runs Z-positive with ball
            const opZ = -5 + t * 6;
            opponent.current.pos.set(1.5, 0, opZ);
            opponent.current.rot = 0;

            // Player runs parallel then slides
            mainPlayer.current.pos.set(-0.5, 0, opZ); // Starts behind/side
            mainPlayer.current.rot = 0.2; // Angled slightly

            // Ball logic
            if (t < 1.35) {
                 ball.current.pos.copy(opponent.current.pos).add(new THREE.Vector3(0, 0.2, 0.6));
                 ball.current.vel.set(0,0,0);
            } else {
                 // Hit!
                 if (ball.current.vel.lengthSq() === 0) {
                     ball.current.vel.set(10, 5, 5);
                 }
                 ball.current.pos.addScaledVector(ball.current.vel, delta);
                 ball.current.vel.y -= 9.8 * delta;
                 if (ball.current.pos.y < 0.2) ball.current.pos.y = 0.2;
            }

        } else if (type === 'DRIBBLE') {
            // Player runs Z-positive at Opponent
            const plZ = -5 + t * 5;
            mainPlayer.current.pos.set(0, 0, plZ);
            mainPlayer.current.rot = 0;

            // Move player sideways for dribble at specific time
            if (t > 1.3) {
                const shift = Math.min((t - 1.3) * 4, 1.5);
                mainPlayer.current.pos.x = shift;
            }

            // Opponent waits then stumbles
            opponent.current.pos.set(0, 0, 2);
            opponent.current.rot = Math.PI;

            // Ball follows player
            ball.current.pos.copy(mainPlayer.current.pos).add(new THREE.Vector3(0, 0.2, 0.6));
        }

        lightTarget.position.copy(mainPlayer.current.pos);
    });

    return (
        <group>
            <primitive object={lightTarget} />
            <SpotLight 
                position={[0, 15, 0]} 
                target={lightTarget}
                angle={0.5} 
                penumbra={0.5} 
                intensity={2} 
                castShadow 
            />
            
            <Player 
                position={mainPlayer.current.pos} 
                rotation={mainPlayer.current.rot} 
                team={Team.HOME} 
                specialAnim={type}
                animTime={time}
            />
            
            <Player 
                position={opponent.current.pos} 
                rotation={opponent.current.rot} 
                team={Team.AWAY}
                isActive={false}
                specialAnim={type === 'DRIBBLE' && time > 1.3 ? 'STUMBLE' : undefined}
                animTime={type === 'DRIBBLE' ? time - 1.0 : 0} 
            />

            <mesh position={ball.current.pos} castShadow>
                <sphereGeometry args={[0.22]} />
                <primitive object={materials.ball} />
            </mesh>
        </group>
    )
}

const Engine = ({ 
  inputVector, 
  action, 
  isPressing,
  clearAction, 
  onGoal, 
  onFoul,
  gameState,
  setGameState,
  swipeVector
}: GameFieldProps) => {
  const { camera } = useThree();
  const cameraLookAt = useRef(new THREE.Vector3(0,0,0));
  
  const players = useRef<any[]>([]);
  const ball = useRef<{ pos: THREE.Vector3, vel: THREE.Vector3, owner: number | null }>({
    pos: new THREE.Vector3(0, 0.2, 0),
    vel: new THREE.Vector3(0, 0, 0),
    owner: null
  });
  
  const [activePlayerId, setActivePlayerId] = useState(0);
  const switchCooldown = useRef(0);
  const [playerStates, setPlayerStates] = useState<{[key: number]: any}>([]);

  // Initialization
  useMemo(() => {
    const p = [];
    const homePos = [[0, 30],[-15, 25],[15, 25],[-8, 10],[8, 10],[0, 5],[-20, -15],[20, -15],[-7, -15],[7, -15],[0, -38]];
    homePos.forEach((pos, i) => p.push({ id: i, team: Team.HOME, pos: new THREE.Vector3(pos[0], 0, pos[1]), vel: new THREE.Vector3(0,0,0), rot: 0, isFallen: false, isTackling: false }));
    const awayPos = [[0, -30],[-15, -25],[15, -25],[-8, -10],[8, -10],[0, -5],[-20, 15],[20, 15],[-7, 15],[7, 15],[0, 38]];
    awayPos.forEach((pos, i) => p.push({ id: i+11, team: Team.AWAY, pos: new THREE.Vector3(pos[0], 0, pos[1]), vel: new THREE.Vector3(0,0,0), rot: Math.PI, isFallen: false, isTackling: false, decisionCooldown: Math.random() }));
    players.current = p;
  }, []);

  useFrame((state, delta) => {
    const b = ball.current;
    if (switchCooldown.current > 0) switchCooldown.current -= delta;

    // --- STATE: FREEKICK / PENALTY ---
    if (gameState === GameState.FREEKICK || gameState === GameState.PENALTY) {
        const kicker = players.current.find(p => p.id === activePlayerId);
        if (kicker) {
            if (swipeVector && (swipeVector.x !== 0 || swipeVector.y !== 0)) {
                const shotPower = Math.min(Math.sqrt(swipeVector.x**2 + swipeVector.y**2) * 0.15, 1.5); 
                const goalDir = kicker.team === Team.HOME ? -1 : 1;
                b.vel.set(swipeVector.x * 0.5, 4 + shotPower * 5, goalDir * (15 + shotPower * 15));
                b.owner = null;
                setGameState(GameState.PLAYING);
                return;
            }
            const goalZ = kicker.team === Team.HOME ? -FIELD_LENGTH/2 : FIELD_LENGTH/2;
            const directionToGoal = new THREE.Vector3(0, 0, goalZ).sub(b.pos).normalize();
            const camPos = b.pos.clone().sub(directionToGoal.clone().multiplyScalar(8)).add(new THREE.Vector3(0, 4, 0));
            camera.position.lerp(camPos, 0.1);
            cameraLookAt.current.lerp(new THREE.Vector3(0, 2, goalZ), 0.1);
            camera.lookAt(cameraLookAt.current);
        }
        return;
    }

    if (gameState !== GameState.PLAYING) return;

    // 1. Auto-Switching (Debounced)
    if ((b.owner === null || players.current[b.owner]?.team === Team.AWAY) && switchCooldown.current <= 0) {
        let closestDist = Infinity;
        let closestId = activePlayerId;
        players.current.forEach(p => {
            if (p.team === Team.HOME) {
                const dist = p.pos.distanceTo(b.pos);
                if (dist < closestDist) { closestDist = dist; closestId = p.id; }
            }
        });
        
        const currentDist = players.current[activePlayerId]?.pos.distanceTo(b.pos) || Infinity;
        if (closestId !== activePlayerId && closestDist < currentDist - 3) {
            setActivePlayerId(closestId);
            switchCooldown.current = 0.5;
        }
    }

    // 2. Player Physics
    players.current.forEach(p => {
        p.vel.multiplyScalar(0.9);
        
        if (p.isFallen) {
             if (Math.random() < 0.02) p.isFallen = false; // Faster recovery
             return;
        }
        if (p.isTackling) {
             p.vel.multiplyScalar(0.92); 
             if (p.vel.length() < 1.5) p.isTackling = false;
        }

        if (p.id === activePlayerId) {
            // --- USER CONTROL ---
            let moveX = 0;
            let moveZ = 0;

            if (!p.isTackling) {
                // Joystick / WASD movement
                if (inputVector.x !== 0 || inputVector.y !== 0) {
                    const inputMag = Math.sqrt(inputVector.x**2 + inputVector.y**2);
                    const speed = Math.min(inputMag, 1.0) * PLAYER_SPEED;
                    moveX = inputVector.x * speed;
                    moveZ = inputVector.y * speed;
                    
                    const angle = Math.atan2(inputVector.x, inputVector.y);
                    let rotDiff = angle - p.rot;
                    while (rotDiff > Math.PI) rotDiff -= Math.PI * 2;
                    while (rotDiff < -Math.PI) rotDiff += Math.PI * 2;
                    p.rot += rotDiff * 0.2;
                }
                
                // Pressing Logic - AUGMENTS movement
                if(isPressing) {
                    const dirToBall = new THREE.Vector3().subVectors(b.pos, p.pos).normalize();
                    moveX += dirToBall.x * PLAYER_SPEED * 0.4;
                    moveZ += dirToBall.z * PLAYER_SPEED * 0.4;

                    // Auto-Steal
                    const ballOwner = players.current.find(pl => pl.id === b.owner);
                    if(ballOwner && ballOwner.team !== p.team && p.pos.distanceTo(ballOwner.pos) < STEAL_RANGE) {
                        if(Math.random() < STEAL_CHANCE * delta * 20) { // Frame-rate independent chance
                           b.owner = null;
                           b.vel.add(new THREE.Vector3(Math.random()-0.5, 0, Math.random()-0.5).multiplyScalar(5));
                        }
                    }
                }

                p.vel.x = THREE.MathUtils.lerp(p.vel.x, moveX, 0.2);
                p.vel.z = THREE.MathUtils.lerp(p.vel.z, moveZ, 0.2);
            }
            
            if (action === 'TACKLE' && !p.isTackling) {
                p.isTackling = true;
                const tackleDir = new THREE.Vector3(Math.sin(p.rot), 0, Math.cos(p.rot));
                p.vel.copy(tackleDir.multiplyScalar(TACKLE_FORCE));
                clearAction();
            }

            if (p.isTackling) {
                players.current.forEach(other => {
                    if (other.id !== p.id && other.team !== p.team && !other.isFallen && other.pos.distanceTo(p.pos) < TACKLE_RANGE) {
                        other.isFallen = true;
                        other.vel.add(p.vel.clone().multiplyScalar(0.5));
                        if (b.owner === other.id) {
                            b.owner = null;
                            if (Math.random() > 0.3) {
                                b.vel.add(new THREE.Vector3(Math.random(), 0.5, Math.random()).multiplyScalar(8));
                                onFoul(); 
                                setGameState(GameState.FREEKICK); 
                            } else {
                                b.vel.add(p.vel.clone().multiplyScalar(0.3));
                            }
                        }
                    }
                });
            }

        } else {
             // --- AI LOGIC ---
             if (p.decisionCooldown > 0) p.decisionCooldown -= delta;

             if (b.owner === p.id) { // AI has the ball
                if (p.decisionCooldown <= 0) {
                    p.decisionCooldown = AI_PASS_DECISION_TIME;
                    const goalZ = p.team === Team.HOME ? -FIELD_LENGTH / 2 : FIELD_LENGTH / 2;
                    const distToGoal = Math.abs(p.pos.z - goalZ);
                    
                    // 1. Shoot?
                    if (distToGoal < AI_SHOOTING_RANGE && Math.random() > 0.5) {
                        const aimDir = new THREE.Vector3(0, 0, Math.sign(goalZ - p.pos.z)).normalize();
                        b.vel.copy(aimDir.multiplyScalar(SHOOT_FORCE * 0.8));
                        b.vel.y = 5 + Math.random() * 5;
                        b.owner = null;
                    } 
                    // 2. Pass?
                    else {
                        let bestTarget = null;
                        let minScore = Infinity;
                        players.current.forEach(mate => {
                            if (mate.team === p.team && mate.id !== p.id) {
                                const dirToMate = new THREE.Vector3().subVectors(mate.pos, p.pos);
                                // Is teammate ahead?
                                if (Math.sign(dirToMate.z) === Math.sign(goalZ - p.pos.z)) {
                                    const dist = dirToMate.length();
                                    // Simple score: distance + how far they are from goal
                                    const score = dist - mate.pos.z * Math.sign(goalZ);
                                    if (score < minScore) {
                                        minScore = score;
                                        bestTarget = mate;
                                    }
                                }
                            }
                        });

                        if (bestTarget) {
                            const passDir = new THREE.Vector3().subVectors(bestTarget.pos, p.pos).normalize();
                            b.vel.copy(passDir.multiplyScalar(PASS_FORCE));
                            b.owner = null;
                        } else {
                           // 3. Dribble
                           p.vel.z += Math.sign(goalZ - p.pos.z) * AI_SPEED;
                        }
                    }
                }
                // Dribble while thinking
                const goalZ = p.team === Team.HOME ? -FIELD_LENGTH/2 : FIELD_LENGTH/2;
                p.vel.z += (goalZ - p.pos.z) * 0.005;

             } else { // AI on defense
                 const distToBall = p.pos.distanceTo(b.pos);
                 if (distToBall < 15) {
                     const dir = new THREE.Vector3().subVectors(b.pos, p.pos).normalize();
                     p.vel.addScaledVector(dir, 0.5);

                     // AI Tackle
                     const ballOwner = players.current.find(pl => pl.id === b.owner);
                     if (ballOwner && ballOwner.team !== p.team && distToBall < TACKLE_RANGE && !p.isTackling && Math.random() < AI_TACKLE_CHANCE) {
                         p.isTackling = true;
                         p.vel.copy(dir.multiplyScalar(TACKLE_FORCE * 0.9));
                     }
                 }
             }
            if (p.vel.length() > 0.5) p.rot = Math.atan2(p.vel.x, p.vel.z);
        }

        p.pos.addScaledVector(p.vel, delta);
        p.pos.x = THREE.MathUtils.clamp(p.pos.x, -FIELD_WIDTH/2, FIELD_WIDTH/2);
        p.pos.z = THREE.MathUtils.clamp(p.pos.z, -FIELD_LENGTH/2, FIELD_LENGTH/2);
    });

    // 3. Ball Physics
    if (b.owner === null) {
        b.pos.addScaledVector(b.vel, delta);
        b.vel.multiplyScalar(BALL_FRICTION);
        if (b.pos.y > 0.2) {
            b.vel.y -= 25 * delta;
            if (b.pos.y < 0.2) { b.pos.y = 0.2; b.vel.y *= -0.6; }
        } else b.pos.y = 0.2;

        players.current.forEach(p => {
            if (!p.isFallen && !p.isTackling && p.pos.distanceTo(b.pos) < DRIBBLE_DISTANCE) {
                b.owner = p.id;
            }
        });
    } else {
        const owner = players.current.find(p => p.id === b.owner);
        if (owner && !owner.isFallen) {
            const targetX = owner.pos.x + Math.sin(owner.rot) * 0.8;
            const targetZ = owner.pos.z + Math.cos(owner.rot) * 0.8;
            b.pos.lerp(new THREE.Vector3(targetX, 0.2, targetZ), 0.4);
            b.vel.set(0,0,0);

            if (owner.id === activePlayerId && action) {
                if (action === 'SHOOT') {
                    const aimDir = new THREE.Vector3(Math.sin(owner.rot), 0, Math.cos(owner.rot));
                    b.vel.copy(aimDir.multiplyScalar(SHOOT_FORCE));
                    b.vel.y = 8;
                    b.owner = null;
                } else if (action === 'PASS') {
                    // --- DIRECTIONAL PASS LOGIC ---
                    let passDir: THREE.Vector3;
                    if(inputVector.x !== 0 || inputVector.y !== 0) {
                        const aimAngle = Math.atan2(inputVector.x, inputVector.y);
                        let bestTarget = null;
                        let minAngleDiff = AI_PASS_ACCURACY_CONE;

                        players.current.forEach(teammate => {
                            if (teammate.id !== owner.id && teammate.team === owner.team) {
                                const dirToMate = new THREE.Vector3().subVectors(teammate.pos, owner.pos);
                                const angleToMate = Math.atan2(dirToMate.x, dirToMate.z);
                                let angleDiff = Math.abs(aimAngle - angleToMate);
                                if (angleDiff > Math.PI) angleDiff = 2 * Math.PI - angleDiff;

                                if (angleDiff < minAngleDiff) {
                                    minAngleDiff = angleDiff;
                                    bestTarget = teammate;
                                }
                            }
                        });
                        
                        if (bestTarget) {
                           passDir = new THREE.Vector3().subVectors(bestTarget.pos, owner.pos).normalize();
                        } else {
                           passDir = new THREE.Vector3(inputVector.x, 0, inputVector.y).normalize();
                        }
                    } else {
                        // Default pass if not aiming
                        passDir = new THREE.Vector3(Math.sin(owner.rot), 0, Math.cos(owner.rot));
                    }
                    b.vel.copy(passDir.multiplyScalar(PASS_FORCE));
                    b.vel.y = 0;
                    b.owner = null;
                }
                clearAction();
            }
        } else {
            b.owner = null;
        }
    }

    if (b.pos.z > FIELD_LENGTH/2 && Math.abs(b.pos.x) < 3.66 && b.pos.y < 2.44) onGoal(Team.AWAY);
    if (b.pos.z < -FIELD_LENGTH/2 && Math.abs(b.pos.x) < 3.66 && b.pos.y < 2.44) onGoal(Team.HOME);
    
    if (Math.abs(b.pos.x) > FIELD_WIDTH/2) { b.pos.x = Math.sign(b.pos.x)*FIELD_WIDTH/2; b.vel.x *= -0.8; b.owner = null; }
    if (Math.abs(b.pos.z) > FIELD_LENGTH/2) { b.pos.z = Math.sign(b.pos.z)*FIELD_LENGTH/2; b.vel.z *= -0.8; b.owner = null; }

    const targetPos = new THREE.Vector3(b.pos.x, 0, b.pos.z);
    const normalizedZ = Math.abs(b.pos.z) / (FIELD_LENGTH/2);
    const yOffset = THREE.MathUtils.lerp(30, 22, normalizedZ);
    const zOffset = THREE.MathUtils.lerp(25, 18, normalizedZ);
    const camOffset = new THREE.Vector3(0, yOffset, zOffset);
    camera.position.lerp(targetPos.clone().add(camOffset), 0.1);
    cameraLookAt.current.lerp(targetPos, 0.12);
    camera.lookAt(cameraLookAt.current);

    const newStates: any = {};
    players.current.forEach(p => {
        newStates[p.id] = { 
            pos: [p.pos.x, p.pos.y, p.pos.z], 
            rot: p.rot, 
            speed: p.vel.length(), 
            team: p.team, 
            id: p.id,
            isTackling: p.isTackling,
            isFallen: p.isFallen
        };
    });
    setPlayerStates(newStates);
  });

  return (
    <group>
       <Referee ballPos={ball.current.pos} />
       {Object.values(playerStates).map((p: any) => (
           <Player 
             key={p.id} 
             position={p.pos} 
             rotation={p.rot}
             team={p.team}
             velocityLength={p.speed}
             isActive={p.id === activePlayerId}
             isTackling={p.isTackling}
             isFallen={p.isFallen}
           />
       ))}
       <mesh position={[ball.current.pos.x, ball.current.pos.y, ball.current.pos.z]} castShadow>
          <sphereGeometry args={[0.22, 32, 32]} />
          <primitive object={materials.ball} />
       </mesh>
       {(gameState === GameState.FREEKICK) && (
           <line>
              <bufferGeometry attach="geometry" onUpdate={geo => {
                   const p = ball.current.pos;
                   const targetZ = players.current[activePlayerId]?.team === Team.HOME ? -FIELD_LENGTH/2 : FIELD_LENGTH/2;
                   const pts = [p, new THREE.Vector3(0, 1, targetZ)];
                   if(geo) {
                       geo.setFromPoints(pts);
                   }
              }} />
              <lineBasicMaterial attach="material" color="yellow" />
           </line>
       )}
    </group>
  );
};

const Game3D: React.FC<GameFieldProps> = (props) => {
  return (
    <Canvas shadows dpr={[1, 1.5]} gl={{ antialias: true }}>
      <PerspectiveCamera makeDefault fov={45} position={[0, 40, 40]} />
      <fog attach="fog" args={['#334155', 30, 110]} />
      <ambientLight intensity={0.5} />
      <directionalLight position={[-20, 50, 20]} castShadow intensity={1.5} shadow-mapSize={[1024, 1024]} />
      <Environment preset="night" />
      <SoftShadows size={25} samples={10} focus={0} />
      <Stadium />
      <Pitch />
      <Goal position={[0, 0.1, -FIELD_LENGTH/2]} rotation={0} />
      <Goal position={[0, 0.1, FIELD_LENGTH/2]} rotation={Math.PI} />
      {props.gameState === GameState.ANIMATION_SHOWCASE ? (
          <ShowcaseEngine type={props.showcaseAnim || 'SLIDE'} />
      ) : (
          <Engine {...props} />
      )}
    </Canvas>
  );
};

export default Game3D;