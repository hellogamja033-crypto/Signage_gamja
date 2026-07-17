-- Phase 3: 플레이어 · 긴급방송 · 문의
SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
GO

IF COL_LENGTH('dbo.signage_devices', 'player_last_seen_at') IS NULL
    ALTER TABLE dbo.signage_devices ADD player_last_seen_at DATETIME2(0) NULL;
GO

IF OBJECT_ID(N'dbo.signage_emergency_broadcasts', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.signage_emergency_broadcasts (
        id          INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
        agent_id    INT NOT NULL,
        title       NVARCHAR(200) NOT NULL,
        message     NVARCHAR(MAX) NOT NULL,
        is_active   BIT NOT NULL CONSTRAINT DF_signage_emergency_active DEFAULT (1),
        started_at  DATETIME2(0) NOT NULL CONSTRAINT DF_signage_emergency_start DEFAULT (SYSDATETIME()),
        ends_at     DATETIME2(0) NULL,
        scope_type  NVARCHAR(20) NOT NULL CONSTRAINT DF_signage_emergency_scope DEFAULT (N'all'),
        created_at  DATETIME2(0) NOT NULL CONSTRAINT DF_signage_emergency_created DEFAULT (SYSDATETIME())
    );
    CREATE INDEX IX_signage_emergency_agent ON dbo.signage_emergency_broadcasts(agent_id, is_active);
END
GO

IF OBJECT_ID(N'dbo.signage_contact_inquiries', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.signage_contact_inquiries (
        id          INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
        name        NVARCHAR(100) NOT NULL,
        phone       NVARCHAR(50) NULL,
        email       NVARCHAR(200) NULL,
        message     NVARCHAR(MAX) NOT NULL,
        status      NVARCHAR(20) NOT NULL CONSTRAINT DF_signage_inquiry_status DEFAULT (N'new'),
        created_at  DATETIME2(0) NOT NULL CONSTRAINT DF_signage_inquiry_created DEFAULT (SYSDATETIME()),
        deleted     BIT NOT NULL CONSTRAINT DF_signage_inquiry_deleted DEFAULT (0)
    );
END
GO
