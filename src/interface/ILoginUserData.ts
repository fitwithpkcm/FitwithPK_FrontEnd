export interface ILoginUserData {
    token: string
    info: Info
}

export interface Info {
    guestFeatures?: string[]
    IdUser?: number
    EmailID: string
    FirstName: string
    LastName: string
    IsAdmin: number
    IsUser: number
    Attributes: string
}