// seedRBAC.js
const connect = require('../db');
const argon2 = require('argon2');

async function seed() {
  try {
    // ==============================
    // TENANTS
    // ==============================
    const tenants = ['igreja', 'academia'];

    // ==============================
    // TENANT DATA
    // ==============================
    for (const tenant of tenants) {
      const tenantDb = await connect(tenant);

      console.log(`Populando tenant: ${tenant}`);

      // 1. Roles
      const roles = [
        { roleId: 'admin', name: 'Administrador', isActive: true },
        { roleId: 'user', name: 'Usuário', isActive: true },
      ];
      await tenantDb.collection('roles').deleteMany({});
      await tenantDb.collection('roles').insertMany(roles);

      // 2. Resource Groups
      const resourceGroups = [
        { groupId: 'usuarios', title: 'Usuários', icon: 'user', position: 1 },
        { groupId: 'relatorios', title: 'Relatórios', icon: 'chart', position: 2 },
      ];
      await tenantDb.collection('resource_groups').deleteMany({});
      await tenantDb.collection('resource_groups').insertMany(resourceGroups);

      // 3. Resources
      const resources = [
        { resourceId: 'user.create', name: 'Criar Usuário', uri: '/usercreate', groupId: 'usuarios' },
        { resourceId: 'user.update', name: 'Editar Usuário', uri: '/userupdate', groupId: 'usuarios' },
        { resourceId: 'report.view', name: 'Visualizar Relatório', uri: '/reportview', groupId: 'relatorios' },
      ];
      await tenantDb.collection('resources').deleteMany({});
      await tenantDb.collection('resources').insertMany(resources);

      // 4. RoleResources
      const roleResources = [
        { roleId: 'admin', resourceIds: ['user.create', 'user.update', 'report.view'] },
        { roleId: 'user', resourceIds: ['report.view'] },
      ];
      await tenantDb.collection('role_resources').deleteMany({});
      await tenantDb.collection('role_resources').insertMany(roleResources);

      console.log(`✅ Tenant ${tenant} populado com sucesso`);
    }

    console.log('🎉 Massa RBAC criada para todos os tenants!');
    process.exit(0);

  } catch (err) {
    console.error('❌ Erro ao criar massa RBAC:', err);
    process.exit(1);
  }
}

seed();
