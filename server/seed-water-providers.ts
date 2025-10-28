// Seed script for Water Service Providers in Dominican Republic
import { drizzle } from 'drizzle-orm/neon-serverless';
import { Pool } from '@neondatabase/serverless';
import { serviceProviders, waterProjects, serviceProviderUsers } from '@shared/schema';
import bcrypt from 'bcrypt';
import ws from "ws";
import { neonConfig } from '@neondatabase/serverless';

neonConfig.webSocketConstructor = ws;

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const db = drizzle(pool, { schema: { serviceProviders, waterProjects, serviceProviderUsers } });

async function seedWaterProviders() {
  console.log('🌊 Iniciando la siembra de prestadoras de servicios de agua...');

  try {
    // Seed Service Providers
    const providers = await db.insert(serviceProviders).values([
      {
        code: 'coraasan',
        name: 'CORAASAN',
        fullName: 'Corporación del Acueducto y Alcantarillado de Santiago',
        description: 'Prestadora de servicios de agua potable y alcantarillado de Santiago y la región del Cibao',
        contactInfo: {
          email: 'info@coraasan.gob.do',
          phone: '+1-809-583-7271',
          address: 'Av. Circunvalación Norte, Santiago, República Dominicana',
          website: 'https://coraasan.gob.do'
        },
        isActive: true,
      },
      {
        code: 'inapa',
        name: 'INAPA',
        fullName: 'Instituto Nacional de Aguas Potables y Alcantarillados',
        description: 'Instituto nacional responsable del suministro de agua potable y servicios de alcantarillado',
        contactInfo: {
          email: 'info@inapa.gob.do',
          phone: '+1-809-598-1382',
          address: 'Av. Máximo Gómez No. 50, Santo Domingo, República Dominicana',
          website: 'https://inapa.gob.do'
        },
        isActive: true,
      },
      {
        code: 'coraavega',
        name: 'CORAAVEGA',
        fullName: 'Corporación del Acueducto y Alcantarillado de La Vega',
        description: 'Prestadora de servicios de agua potable y alcantarillado de La Vega y la región central',
        contactInfo: {
          email: 'info@coraavega.gob.do',
          phone: '+1-809-573-2345',
          address: 'Calle Independencia, La Vega, República Dominicana',
          website: 'https://coraavega.gob.do'
        },
        isActive: true,
      },
      {
        code: 'coaarom',
        name: 'COAAROM',
        fullName: 'Corporación del Acueducto y Alcantarillado de La Romana',
        description: 'Prestadora de servicios de agua potable y alcantarillado de La Romana y el este',
        contactInfo: {
          email: 'info@coaarom.gob.do',
          phone: '+1-809-556-7890',
          address: 'Av. Libertad, La Romana, República Dominicana',
          website: 'https://coaarom.gob.do'
        },
        isActive: true,
      },
      {
        code: 'indhri',
        name: 'INDHRI',
        fullName: 'Instituto Nacional de Recursos Hidráulicos',
        description: 'Instituto responsable de la gestión de recursos hidráulicos y proyectos de riego',
        contactInfo: {
          email: 'info@indhri.gob.do',
          phone: '+1-809-535-4567',
          address: 'Av. Jiménez Moya No. 340, Santo Domingo, República Dominicana',
          website: 'https://indhri.gob.do'
        },
        isActive: true,
      }
    ]).returning();

    console.log(`✅ ${providers.length} prestadoras de servicios creadas exitosamente`);

    // Seed default admin users for each provider
    const hashedPassword = await bcrypt.hash('admin123', 10);
    
    const adminUsers = await db.insert(serviceProviderUsers).values([
      {
        serviceProvider: 'coraasan',
        username: 'admin_coraasan',
        password: hashedPassword,
        email: 'admin@coraasan.gob.do',
        firstName: 'Administrador',
        lastName: 'CORAASAN',
        role: 'organization_admin',
        isActive: true,
      },
      {
        serviceProvider: 'inapa',
        username: 'admin_inapa',
        password: hashedPassword,
        email: 'admin@inapa.gob.do',
        firstName: 'Administrador',
        lastName: 'INAPA',
        role: 'organization_admin',
        isActive: true,
      },
      {
        serviceProvider: 'coraavega',
        username: 'admin_coraavega',
        password: hashedPassword,
        email: 'admin@coraavega.gob.do',
        firstName: 'Administrador',
        lastName: 'CORAAVEGA',
        role: 'organization_admin',
        isActive: true,
      },
      {
        serviceProvider: 'coaarom',
        username: 'admin_coaarom',
        password: hashedPassword,
        email: 'admin@coaarom.gob.do',
        firstName: 'Administrador',
        lastName: 'COAAROM',
        role: 'organization_admin',
        isActive: true,
      },
      {
        serviceProvider: 'indhri',
        username: 'admin_indhri',
        password: hashedPassword,
        email: 'admin@indhri.gob.do',
        firstName: 'Administrador',
        lastName: 'INDHRI',
        role: 'organization_admin',
        isActive: true,
      }
    ]).returning();

    console.log(`✅ ${adminUsers.length} usuarios administradores creados exitosamente`);

    // Seed sample water projects for each provider
    const sampleProjects = await db.insert(waterProjects).values([
      {
        name: 'Proyecto de Mejoramiento del Sistema de Agua Potable - Santiago Centro',
        description: 'Modernización y ampliación del sistema de distribución de agua potable en el centro de Santiago',
        objectives: 'Mejorar la calidad y continuidad del servicio de agua potable para 50,000 habitantes del centro de Santiago',
        serviceProviderId: providers.find(p => p.code === 'coraasan')!.id,
        createdBy: adminUsers.find(u => u.serviceProvider === 'coraasan')!.id,
        administratorId: adminUsers.find(u => u.serviceProvider === 'coraasan')!.id,
        initialBudget: '15000000.00',
        currentBudget: '15000000.00',
        totalExpenses: '0.00',
        currency: 'DOP',
        startDate: new Date('2024-01-15'),
        endDate: new Date('2024-12-31'),
        estimatedDuration: 350,
        status: 'active',
        priority: 'high',
        programType: 'results-based',
        fundingSource: 'world-bank',
      },
      {
        name: 'Programa Nacional de Mejoramiento de Acueductos Rurales',
        description: 'Construcción y rehabilitación de sistemas de agua potable en comunidades rurales',
        objectives: 'Garantizar el acceso al agua potable a 25,000 personas en zonas rurales del país',
        serviceProviderId: providers.find(p => p.code === 'inapa')!.id,
        createdBy: adminUsers.find(u => u.serviceProvider === 'inapa')!.id,
        administratorId: adminUsers.find(u => u.serviceProvider === 'inapa')!.id,
        initialBudget: '28500000.00',
        currentBudget: '28500000.00',
        totalExpenses: '0.00',
        currency: 'DOP',
        startDate: new Date('2024-02-01'),
        endDate: new Date('2025-01-31'),
        estimatedDuration: 365,
        status: 'active',
        priority: 'critical',
        programType: 'ipf',
        fundingSource: 'government',
      },
      {
        name: 'Proyecto de Saneamiento y Tratamiento de Aguas Residuales - La Vega',
        description: 'Construcción de planta de tratamiento de aguas residuales y red de alcantarillado',
        objectives: 'Implementar sistema integral de saneamiento para mejorar la salud pública y proteger el medio ambiente',
        serviceProviderId: providers.find(p => p.code === 'coraavega')!.id,
        createdBy: adminUsers.find(u => u.serviceProvider === 'coraavega')!.id,
        administratorId: adminUsers.find(u => u.serviceProvider === 'coraavega')!.id,
        initialBudget: '42000000.00',
        currentBudget: '42000000.00',
        totalExpenses: '0.00',
        currency: 'DOP',
        startDate: new Date('2024-03-01'),
        endDate: new Date('2025-08-31'),
        estimatedDuration: 548,
        status: 'planning',
        priority: 'high',
        programType: 'results-based',
        fundingSource: 'mixed',
      },
      {
        name: 'Sistema de Riego Inteligente Valle del Cibao',
        description: 'Implementación de sistema de riego tecnificado con sensores IoT para optimizar el uso del agua',
        objectives: 'Aumentar la eficiencia del riego en 5,000 hectáreas de cultivo y reducir el consumo de agua en 30%',
        serviceProviderId: providers.find(p => p.code === 'indhri')!.id,
        createdBy: adminUsers.find(u => u.serviceProvider === 'indhri')!.id,
        administratorId: adminUsers.find(u => u.serviceProvider === 'indhri')!.id,
        initialBudget: '18750000.00',
        currentBudget: '18750000.00',
        totalExpenses: '0.00',
        currency: 'DOP',
        startDate: new Date('2024-04-01'),
        endDate: new Date('2024-11-30'),
        estimatedDuration: 243,
        status: 'active',
        priority: 'medium',
        programType: 'ipf',
        fundingSource: 'world-bank',
      }
    ]).returning();

    console.log(`✅ ${sampleProjects.length} proyectos de muestra creados exitosamente`);

    console.log('\n🎉 ¡Siembra completada exitosamente!');
    console.log('\n📋 Resumen:');
    console.log(`   • ${providers.length} prestadoras de servicios de agua`);
    console.log(`   • ${adminUsers.length} usuarios administradores`);
    console.log(`   • ${sampleProjects.length} proyectos de agua`);
    console.log('\n🔐 Credenciales de acceso:');
    console.log('   Usuario: admin_[prestadora] (ej: admin_coraasan)');
    console.log('   Contraseña: admin123');

  } catch (error) {
    console.error('❌ Error durante la siembra:', error);
  } finally {
    await pool.end();
  }
}

// Run the seed function if this file is executed directly
if (import.meta.url === `file://${process.argv[1]}`) {
  seedWaterProviders();
}

export { seedWaterProviders };